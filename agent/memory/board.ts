import { defineMemory } from "eve/memory";
import { fileMemory } from "eve/memory/file";

// 상태판: 팀 전체가 하나를 함께 씁니다(주간 점검 예약 실행 포함).
export default defineMemory({
  description:
    "상태판. 일정표·할 일·작업 일지를 한 줄씩 남겨 다음 날 이어서 일합니다. 형식: '[일정] 날짜 내용', '[할 일] 내용', '[일지] 날짜 한 일', '[규칙 제안] 내용'.",
  provider: fileMemory({ maxCharacters: 8_000 }),
  scope: "team",
});
