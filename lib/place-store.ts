import { createHash, hkdfSync } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BlobPreconditionFailedError, get, put } from "@vercel/blob";

// 플레이스 운영실 기록을 사용자별 JSON 한 개로 저장합니다.
// 배포 환경: Supabase(설정돼 있으면 우선) 또는 Vercel Blob(비공개). 개발 환경: 임시 폴더의 파일.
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

// Supabase(Postgres) 저장. 표에는 직접 접근하지 못하고, 비밀값을 확인하는 함수 두 개로만 읽고 씁니다.
// Blob 과 달리 쓰기 횟수 한도가 없어 여러 중개사가 함께 써도 막히지 않습니다.
function databaseStore(folder: string, url: string, apiKey: string, secret: string): PlaceStore {
  async function call(name: string, args: Record<string, unknown>): Promise<unknown> {
    const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: apiKey, Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ p_secret: secret, p_folder: folder, ...args }),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`place store ${name} failed: ${response.status}`);
    return response.json();
  }
  return {
    async read(userKey) {
      const rows = (await call("land3_place_read", { p_key: userKey })) as { body: string; revision: number }[];
      const row = Array.isArray(rows) ? rows[0] : undefined;
      return row ? { text: row.body, revision: String(row.revision) } : null;
    },
    async write(userKey, text, revision) {
      const next = await call("land3_place_write", {
        p_key: userKey,
        p_body: text,
        p_revision: revision === null ? null : Number(revision),
      });
      return typeof next === "number" ? { ok: true, revision: String(next) } : { ok: false };
    },
  };
}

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
  const { PLACE_STORE_URL, PLACE_STORE_KEY, BETTER_AUTH_SECRET } = process.env;
  if (PLACE_STORE_URL && PLACE_STORE_KEY && BETTER_AUTH_SECRET) {
    // 저장소 접근 비밀값은 따로 두지 않고 서버 비밀값에서 만들어 씁니다.
    const secret = Buffer.from(hkdfSync("sha256", BETTER_AUTH_SECRET, "land3", "place-store", 32)).toString("hex");
    return databaseStore(folder, PLACE_STORE_URL, PLACE_STORE_KEY, secret);
  }
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) return blobStore(folder);
  if (process.env.NODE_ENV === "development") return devFileStore(folder);
  return null;
}
