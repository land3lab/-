import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { getPlaceStore, userKeyFromEmail } from "@/lib/place-store";

// 플레이스 운영실(public/place.html)의 계정 동기화 API.
// 로그인으로 확인한 사용자에게만 그 사용자의 기록을 읽고 씁니다.

const MAX_BYTES = 2_000_000;
const LIST_KEYS = ["ranks", "plans", "reports", "changes"] as const;
const NO_STORE = { "Cache-Control": "private, no-store" };

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: NO_STORE });

async function currentUserKey(): Promise<string | null> {
  if (process.env.NODE_ENV === "development") return "dev";
  const session = await auth.api.getSession({ headers: await headers() });
  return session ? userKeyFromEmail(session.user.email) : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** 모양만 확인합니다. 항목별 세부 검증은 화면이 읽을 때 다시 합니다. */
function looksLikeState(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  if (!isRecord(value.office) || !isRecord(value.profile) || !isRecord(value.check)) return false;
  return LIST_KEYS.every((key) => {
    const list = value[key];
    return Array.isArray(list) && list.length <= 10_000;
  });
}

export async function GET() {
  const userKey = await currentUserKey();
  if (!userKey) return json({ error: "unauthorized" }, 401);
  const store = getPlaceStore();
  if (!store) return json({ error: "storage_unavailable" }, 503);

  const stored = await store.read(userKey);
  if (!stored) return json({ state: null, revision: null });
  return json({ state: JSON.parse(stored.text), revision: stored.revision });
}

export async function PUT(request: Request) {
  const userKey = await currentUserKey();
  if (!userKey) return json({ error: "unauthorized" }, 401);
  const store = getPlaceStore();
  if (!store) return json({ error: "storage_unavailable" }, 503);

  const raw = await request.text();
  if (raw.length > MAX_BYTES) return json({ error: "too_large" }, 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (!isRecord(body) || !looksLikeState(body.state)) return json({ error: "invalid_state" }, 400);
  const revision = typeof body.revision === "string" ? body.revision : null;

  const result = await store.write(userKey, JSON.stringify(body.state), revision);
  if (!result.ok) return json({ error: "conflict" }, 409);
  return json({ revision: result.revision });
}
