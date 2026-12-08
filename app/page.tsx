import { redirect } from "next/navigation";

// 첫 화면은 플레이스 운영실로 보냅니다. 로그인 확인은 /place 가 합니다.
export default function Page() {
  redirect("/place");
}
