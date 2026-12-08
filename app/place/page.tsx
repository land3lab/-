import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { PlaceSignIn } from "@/app/place/sign-in";
import { auth, placeLoginProviders } from "@/lib/auth";

export const metadata: Metadata = {
  title: "랜드3 플레이스 운영실",
  description: "스마트플레이스 진단, 검색 순위 기록, 검색광고 설계와 상담 성과 관리",
};

// 운영실 화면은 public/place.html 한 파일입니다. 여기서는 로그인만 확인하고 넘깁니다.
export default async function PlacePage() {
  if (process.env.NODE_ENV !== "development") {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session) return <PlaceSignIn providers={placeLoginProviders} />;
  }
  redirect("/place.html");
}
