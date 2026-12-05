import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";

import { savePost } from "../lib/wordpress";

export default defineTool({
  description:
    "임시글을 공개(발행)합니다. 발행 버튼은 언제나 사람이 누릅니다: 매번 사람의 승인이 필요합니다. 검수관의 검수를 마친 글에만 요청하고, review_summary에 검수 결과(❌ ⚠️ 💡 개수와 처리 내용)를 적으세요.",
  inputSchema: z.object({
    id: z.number().int().positive(),
    title: z.string().min(1),
    review_summary: z.string().min(1),
  }),
  approval: always(),
  async execute({ id }, ctx) {
    return savePost(id, { status: "publish" }, ctx.abortSignal);
  },
});
