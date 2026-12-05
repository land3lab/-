import { defineTool } from "eve/tools";
import { z } from "zod";

import { listPosts } from "../lib/wordpress";

export default defineTool({
  description:
    "워드프레스 글 목록을 최근 수정순으로 가져옵니다(읽기 전용). status로 임시글(draft)과 공개글(publish)을 고릅니다.",
  inputSchema: z.object({
    status: z.enum(["draft", "publish", "draft,publish"]).default("draft,publish"),
    limit: z.number().int().min(1).max(50).default(20),
  }),
  async execute({ status, limit }, ctx) {
    return { posts: await listPosts(status, limit, ctx.abortSignal) };
  },
});
