import type { Metadata } from "next";
import { PlaceTool } from "./place-tool";

export const metadata: Metadata = {
  title: "네이버 플레이스 최적화 도구",
  description: "플레이스 진단 체크리스트, 키워드 조합기, 광고 예산 계산기",
};

export default function PlacePage() {
  return <PlaceTool />;
}
