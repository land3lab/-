import { defineTool } from "eve/tools";
import { z } from "zod";

import { getPost } from "../lib/wordpress";

export default defineTool({
  description: "워드프레스 글 하나의 제목·요약·본문 전문을 가져옵니다(읽기 전용).",
  inputSchema: z.object({ id: z.number().int().positive() }),
  async execute({ id }, ctx) {
    return getPost(id, ctx.abortSignal);
  },
});
