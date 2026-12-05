import { defineAgent } from "eve";

// 편집장·검수관과 다른 모델을 씁니다.
export default defineAgent({
  description:
    "조사관. 글감·법령·시장 자료 조사와 공개된 사이트 점검(깨진 링크, 오래된 정보, 애드센스 준비도 등)을 하고 ❌ ⚠️ 💡 양식으로 출처를 붙여 보고합니다. 조사 대상과 범위를 message에 넣어 주세요. 사이트는 수정하지 않습니다.",
  model: "google/gemini-3.5-flash",
});
