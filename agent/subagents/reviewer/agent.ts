import { defineAgent } from "eve";

// 편집장과 다른 모델을 씁니다. 같은 모델은 같은 곳을 놓치기 쉽습니다.
export default defineAgent({
  description:
    "검수관. 공개 전·후의 글을 독립적으로 검수하고 ❌ ⚠️ 💡 양식으로 근거 링크를 붙여 보고합니다. 글 전문과 검수 범위를 message에 넣어 주세요. 원고와 블로그는 수정하지 않습니다.",
  model: "anthropic/claude-sonnet-5",
});
