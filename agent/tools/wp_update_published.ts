import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";

import { savePost } from "../lib/wordpress";

export default defineTool({
  description:
    "이미 공개된 워드프레스 글을 수정합니다. 방문자에게 바로 보이므로 매번 사람의 승인이 필요합니다. reason에 무엇을 왜 바꾸는지와 근거 링크를 적으세요.",
  inputSchema: z.object({
    id: z.number().int().positive(),
    reason: z.string().min(1),
    title: z.string().min(1).optional(),
    content: z.string().min(1).optional(),
    excerpt: z.string().optional(),
  }),
  approval: always(),
  async execute({ id, reason: _reason, ...fields }, ctx) {
    return savePost(id, fields, ctx.abortSignal);
  },
});
