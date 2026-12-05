export interface WpPost {
  id: number;
  status: string;
  link: string;
  modified: string;
  title: string;
  excerpt?: string;
  content?: string;
}

interface RawPost {
  id: number;
  status: string;
  link: string;
  modified: string;
  title: { raw?: string; rendered: string };
  excerpt?: { raw?: string; rendered: string };
  content?: { raw?: string; rendered: string };
}

function config() {
  const url = process.env.WORDPRESS_URL;
  const user = process.env.WORDPRESS_USERNAME;
  const password = process.env.WORDPRESS_APP_PASSWORD;
  if (!url || !user || !password) {
    throw new Error(
      "워드프레스가 연결되어 있지 않습니다. 환경 변수 WORDPRESS_URL, WORDPRESS_USERNAME, WORDPRESS_APP_PASSWORD(응용 프로그램 비밀번호)를 설정해야 합니다.",
    );
  }
  return {
    base: `${url.replace(/\/+$/, "")}/wp-json/wp/v2`,
    authorization: `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`,
  };
}

async function wpRequest<T>(
  path: string,
  init: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const { base, authorization } = config();
  const response = await fetch(`${base}${path}`, {
    method: init.method ?? "GET",
    headers: {
      authorization,
      ...(init.body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: init.signal,
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 500);
    throw new Error(`워드프레스 요청 실패 (${response.status}): ${detail}`);
  }
  return (await response.json()) as T;
}

function toPost(raw: RawPost, withContent = false): WpPost {
  return {
    id: raw.id,
    status: raw.status,
    link: raw.link,
    modified: raw.modified,
    title: raw.title.raw ?? raw.title.rendered,
    ...(withContent
      ? {
          excerpt: raw.excerpt?.raw ?? raw.excerpt?.rendered,
          content: raw.content?.raw ?? raw.content?.rendered,
        }
      : {}),
  };
}

export async function getPost(id: number, signal?: AbortSignal): Promise<WpPost> {
  return toPost(await wpRequest<RawPost>(`/posts/${id}?context=edit`, { signal }), true);
}

export async function listPosts(
  status: string,
  limit: number,
  signal?: AbortSignal,
): Promise<WpPost[]> {
  const raw = await wpRequest<RawPost[]>(
    `/posts?context=edit&status=${status}&per_page=${limit}&orderby=modified&order=desc`,
    { signal },
  );
  return raw.map((post) => toPost(post));
}

export async function savePost(
  id: number | undefined,
  fields: { title?: string; content?: string; excerpt?: string; status?: string },
  signal?: AbortSignal,
): Promise<WpPost> {
  const raw = await wpRequest<RawPost>(id === undefined ? "/posts" : `/posts/${id}`, {
    method: "POST",
    body: fields,
    signal,
  });
  return toPost(raw);
}
