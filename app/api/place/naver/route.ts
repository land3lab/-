import { createHmac } from "node:crypto";

// 네이버 검색광고 API 중계.
// 중개사 각자의 API 키는 그 사람의 브라우저에만 보관하고, 요청할 때마다 받아서
// 서명한 뒤 네이버로 전달합니다. 서버는 키를 저장하거나 기록하지 않습니다.
// 허용한 작업만 전달하며, 입찰가 변경은 화면에서 승인한 목록만 받습니다.

const BASE = process.env.NAVER_SEARCHAD_BASE_URL ?? "https://api.searchad.naver.com";
const NO_STORE = { "Cache-Control": "private, no-store" };
const MIN_BID = 70;
const MAX_BID = 100_000;
const MAX_ITEMS = 200;

type Creds = { readonly apiKey: string; readonly secret: string; readonly customerId: string };
type Json = Record<string, unknown>;

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: NO_STORE });
const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isId = (value: unknown): value is string => typeof value === "string" && /^[\w-]{1,80}$/.test(value);

function readCreds(value: unknown): Creds | null {
  if (!isRecord(value)) return null;
  const { apiKey, secret, customerId } = value;
  if (typeof apiKey !== "string" || typeof secret !== "string" || typeof customerId !== "string") return null;
  if (!/^[\w+/=-]{10,200}$/.test(apiKey) || !/^[\w+/=-]{10,200}$/.test(secret) || !/^\d{1,15}$/.test(customerId)) {
    return null;
  }
  return { apiKey, secret, customerId };
}

class NaverError extends Error {
  constructor(readonly status: number, readonly detail: string) {
    super("naver_error");
  }
}

async function naver(creds: Creds, method: "GET" | "POST" | "PUT", path: string, query = "", body?: unknown) {
  const timestamp = String(Date.now());
  const signature = createHmac("sha256", creds.secret).update(`${timestamp}.${method}.${path}`).digest("base64");
  const response = await fetch(BASE + path + query, {
    method,
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
      "X-Timestamp": timestamp,
      "X-API-KEY": creds.apiKey,
      "X-Customer": creds.customerId,
      "X-Signature": signature,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const text = await response.text();
  if (!response.ok) throw new NaverError(response.status, text.slice(0, 300));
  return text ? (JSON.parse(text) as unknown) : null;
}

const list = (value: unknown): Json[] => (Array.isArray(value) ? value.filter(isRecord) : []);
const pick = (rows: Json[], keys: readonly string[]) =>
  rows.map((row) => Object.fromEntries(keys.map((key) => [key, row[key] ?? null])));

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== request.headers.get("host")) return json({ error: "forbidden" }, 403);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (!isRecord(body)) return json({ error: "invalid_request" }, 400);
  const creds = readCreds(body.creds);
  if (!creds) return json({ error: "invalid_credentials" }, 400);

  try {
    switch (body.op) {
      case "campaigns": {
        const rows = list(await naver(creds, "GET", "/ncc/campaigns"));
        return json({ campaigns: pick(rows, ["nccCampaignId", "name", "campaignTp", "dailyBudget", "userLock"]) });
      }
      case "adgroups": {
        if (!isId(body.campaignId)) return json({ error: "invalid_request" }, 400);
        const rows = list(await naver(creds, "GET", "/ncc/adgroups", `?nccCampaignId=${body.campaignId}`));
        return json({ adgroups: pick(rows, ["nccAdgroupId", "name", "bidAmt", "dailyBudget", "userLock"]) });
      }
      case "keywords": {
        if (!isId(body.adgroupId)) return json({ error: "invalid_request" }, 400);
        const rows = list(await naver(creds, "GET", "/ncc/keywords", `?nccAdgroupId=${body.adgroupId}`));
        return json({ keywords: pick(rows, ["nccKeywordId", "keyword", "bidAmt", "useGroupBidAmt", "userLock"]) });
      }
      case "estimate": {
        const position = Number(body.position);
        const words = Array.isArray(body.keywords) ? body.keywords : [];
        if (![1, 2, 3, 4, 5].includes(position) || !words.length || words.length > MAX_ITEMS) {
          return json({ error: "invalid_request" }, 400);
        }
        if (!words.every((word) => typeof word === "string" && word.length > 0 && word.length <= 100)) {
          return json({ error: "invalid_request" }, 400);
        }
        const device = body.device === "MOBILE" ? "MOBILE" : "PC";
        const result = await naver(creds, "POST", "/estimate/average-position-bid/keyword", "", {
          device,
          items: words.map((key) => ({ key, position })),
        });
        const rows = list(isRecord(result) ? result.estimate : result);
        return json({
          estimates: rows.map((row) => ({ keyword: row.keyword ?? row.key ?? null, bid: row.bid ?? null })),
        });
      }
      case "setBids": {
        if (!isId(body.adgroupId) || body.approved !== true) return json({ error: "invalid_request" }, 400);
        const cap = Number(body.cap);
        const wanted = list(body.bids);
        if (!Number.isInteger(cap) || cap < MIN_BID || cap > MAX_BID || !wanted.length || wanted.length > MAX_ITEMS) {
          return json({ error: "invalid_request" }, 400);
        }
        const bids = new Map<string, number>();
        for (const item of wanted) {
          const bid = Number(item.bid);
          if (!isId(item.id) || !Number.isInteger(bid) || bid % 10 !== 0 || bid < MIN_BID || bid > cap) {
            return json({ error: "invalid_bid" }, 400);
          }
          bids.set(item.id, bid);
        }
        // 네이버는 키워드 전체 정보를 다시 보내야 하므로, 현재 값을 읽어 입찰가만 바꿉니다.
        const current = list(await naver(creds, "GET", "/ncc/keywords", `?nccAdgroupId=${body.adgroupId}`));
        const changed = current
          .filter((row) => typeof row.nccKeywordId === "string" && bids.has(row.nccKeywordId))
          .map((row) => ({ ...row, bidAmt: bids.get(row.nccKeywordId as string), useGroupBidAmt: false }));
        if (changed.length !== bids.size) return json({ error: "keyword_not_found" }, 409);
        const result = list(await naver(creds, "PUT", "/ncc/keywords", "?fields=bidAmt", changed));
        return json({ updated: pick(result, ["nccKeywordId", "keyword", "bidAmt"]) });
      }
      default:
        return json({ error: "unknown_op" }, 400);
    }
  } catch (error) {
    if (error instanceof NaverError) return json({ error: "naver_error", status: error.status, detail: error.detail }, 502);
    return json({ error: "network_error" }, 502);
  }
}
