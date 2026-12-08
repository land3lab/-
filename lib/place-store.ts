import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BlobPreconditionFailedError, get, put } from "@vercel/blob";

// 플레이스 운영실 기록을 사용자별 JSON 한 개로 저장합니다.
// 배포 환경: Vercel Blob(비공개). 개발 환경: 임시 폴더의 파일.
// revision 은 "내가 읽은 뒤로 바뀌지 않았을 때만 쓴다"를 보장하는 값입니다.

export type StoredState = { readonly text: string; readonly revision: string };
export type WriteResult = { readonly ok: true; readonly revision: string } | { readonly ok: false };

export type PlaceStore = {
  read(userKey: string): Promise<StoredState | null>;
  write(userKey: string, text: string, revision: string | null): Promise<WriteResult>;
};

/** 이메일을 그대로 파일 이름에 쓰지 않도록 해시로 바꿉니다. */
export function userKeyFromEmail(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

const blobStore = (folder: string): PlaceStore => ({
  async read(userKey) {
    const result = await get(pathFor(folder, userKey), { access: "private", useCache: false });
    if (!result || result.statusCode !== 200) return null;
    return { text: await new Response(result.stream).text(), revision: result.blob.etag };
  },
  async write(userKey, text, revision) {
    try {
      const blob = await put(pathFor(folder, userKey), text, {
        access: "private",
        addRandomSuffix: false,
        contentType: "application/json",
        ...(revision === null ? { allowOverwrite: false } : { ifMatch: revision }),
      });
      return { ok: true, revision: blob.etag };
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError) return { ok: false };
      // 처음 쓰는 줄 알았는데 다른 기기가 먼저 만든 경우도 충돌로 돌려줍니다.
      if (revision === null && (await blobStore(folder).read(userKey))) return { ok: false };
      throw error;
    }
  },
});

const devDir = join(tmpdir(), "land3-place-dev");
const devRevision = (text: string) => createHash("sha1").update(text).digest("hex");

const devFileStore = (folder: string): PlaceStore => ({
  async read(userKey) {
    try {
      const text = await readFile(join(devDir, folder, `${userKey}.json`), "utf8");
      return { text, revision: devRevision(text) };
    } catch {
      return null;
    }
  },
  async write(userKey, text, revision) {
    const current = await devFileStore(folder).read(userKey);
    if ((current?.revision ?? null) !== revision) return { ok: false };
    await mkdir(join(devDir, folder), { recursive: true });
    await writeFile(join(devDir, folder, `${userKey}.json`), text, "utf8");
    return { ok: true, revision: devRevision(text) };
  },
});

function pathFor(folder: string, userKey: string): string {
  return `${folder}/${userKey}.json`;
}

/** 저장소가 연결되지 않았으면 null. 화면은 기기 저장으로만 동작합니다. */
export function getPlaceStore(folder: "place-state" | "place-keys" = "place-state"): PlaceStore | null {
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) return blobStore(folder);
  if (process.env.NODE_ENV === "development") return devFileStore(folder);
  return null;
}
