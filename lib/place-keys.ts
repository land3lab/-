import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { getPlaceStore } from "@/lib/place-store";

// 중개사별 네이버 검색광고 API 키 보관함.
// 계정마다 다른 열쇠(AES-256-GCM)로 암호화해 비공개 저장소에 둡니다.
// 화면으로는 다시 내려보내지 않고, 서버가 네이버에 요청할 때만 풀어 씁니다.

export type AdKeys = { readonly apiKey: string; readonly secret: string; readonly customerId: string };

function keyFor(userKey: string): Buffer | null {
  const master = process.env.PLACE_KEYS_SECRET || process.env.BETTER_AUTH_SECRET;
  if (!master) {
    if (process.env.NODE_ENV !== "development") return null;
    return Buffer.from(hkdfSync("sha256", "development-place-keys", userKey, "land3-place-keys", 32));
  }
  return Buffer.from(hkdfSync("sha256", master, userKey, "land3-place-keys", 32));
}

/** 저장소나 암호화 열쇠가 없으면 null. 그때는 화면이 기기 저장으로 돌아갑니다. */
export function getKeyVault(userKey: string) {
  const store = getPlaceStore("place-keys");
  const key = keyFor(userKey);
  if (!store || !key) return null;

  return {
    async read(): Promise<AdKeys | null> {
      const stored = await store.read(userKey);
      if (!stored) return null;
      try {
        const { iv, tag, data } = JSON.parse(stored.text) as Record<string, string>;
        if (!iv || !tag || !data) return null;
        const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"));
        decipher.setAuthTag(Buffer.from(tag, "base64"));
        const text = Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
        return JSON.parse(text) as AdKeys;
      } catch {
        return null;
      }
    },
    /** keys 가 null 이면 지웁니다(빈 기록으로 덮어씁니다). */
    async write(keys: AdKeys | null): Promise<boolean> {
      let text = "{}";
      if (keys) {
        const iv = randomBytes(12);
        const cipher = createCipheriv("aes-256-gcm", key, iv);
        const data = Buffer.concat([cipher.update(JSON.stringify(keys), "utf8"), cipher.final()]);
        text = JSON.stringify({
          iv: iv.toString("base64"),
          tag: cipher.getAuthTag().toString("base64"),
          data: data.toString("base64"),
        });
      }
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const current = await store.read(userKey);
        if ((await store.write(userKey, text, current?.revision ?? null)).ok) return true;
      }
      return false;
    },
  };
}
