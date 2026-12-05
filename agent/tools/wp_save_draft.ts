import { defineTool } from "eve/tools";
import { z } from "zod";

import { getPost, savePost } from "../lib/wordpress";

export default defineTool({
  description:
    "워드프레스에 임시글을 새로 만들거나(id 생략) 기존 임시글을 수정합니다. 공개하지 않으며, 이미 공개된 글은 수정할 수 없습니다(그때는 wp_update_published).",
  inputSchema: z.object({
    id: z.number().int().positive().optional(),
    title: z.string().min(1).optional(),
    content: z.string().min(1).optional(),
    excerpt: z.string().optional(),
  }),
  async execute({ id, ...fields }, ctx) {
    if (id === undefined) {
      if (!fields.title || !fields.content) {
        throw new Error("새 임시글에는 title과 content가 모두 필요합니다.");
      }
    } else {
      const current = await getPost(id, ctx.abortSignal);
      if (current.status !== "draft") {
        throw new Error(
          `글 ${id}의 상태가 '${current.status}'입니다. 임시글만 수정할 수 있습니다. 공개된 글은 wp_update_published로 사람의 승인을 받아 수정하세요.`,
        );
      }
    }
    return savePost(id, { ...fields, status: "draft" }, ctx.abortSignal);
  },
});
