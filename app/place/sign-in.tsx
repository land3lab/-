"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

type Provider = "naver" | "kakao" | "google" | "vercel";

const LABEL: Record<Provider, string> = {
  naver: "네이버로 로그인",
  kakao: "카카오로 로그인",
  google: "구글로 로그인",
  vercel: "관리자 로그인 (Vercel)",
};

const STYLE: Record<Provider, React.CSSProperties> = {
  naver: { background: "#03c75a", color: "#fff", borderColor: "#03c75a" },
  kakao: { background: "#fee500", color: "#191919", borderColor: "#fee500" },
  google: { background: "#fff", color: "#1f1f1f", borderColor: "#dadce0" },
  vercel: { background: "transparent", color: "#5b6676", borderColor: "transparent", fontWeight: 500, fontSize: 14 },
};

/** 플레이스 운영실 로그인 화면. 키가 등록된 로그인 방법만 버튼으로 보여 줍니다. */
export function PlaceSignIn({ providers }: { readonly providers: readonly Exclude<Provider, "vercel">[] }) {
  const [pending, setPending] = useState<Provider>();
  const [error, setError] = useState(false);

  async function signIn(provider: Provider) {
    setPending(provider);
    setError(false);
    try {
      const result = await authClient.signIn.social({ callbackURL: "/place", provider });
      if (!result.error) return;
    } catch {
      // 아래에서 안내합니다.
    }
    setPending(undefined);
    setError(true);
  }

  const button = (provider: Provider) => (
    <button
      key={provider}
      type="button"
      disabled={pending !== undefined}
      onClick={() => signIn(provider)}
      style={{
        width: "100%",
        minHeight: 52,
        borderRadius: 14,
        border: "1px solid",
        fontSize: 16,
        fontWeight: 700,
        cursor: "pointer",
        opacity: pending && pending !== provider ? 0.5 : 1,
        ...STYLE[provider],
      }}
    >
      {pending === provider ? "이동하는 중…" : LABEL[provider]}
    </button>
  );

  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        background: "#f3f6f4",
        color: "#0f1a2e",
        fontFamily: "system-ui, 'Apple SD Gothic Neo', 'Malgun Gothic', sans-serif",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 380,
          background: "#fff",
          borderRadius: 24,
          padding: "32px 24px",
          boxShadow: "0 12px 40px rgba(15,26,46,.08)",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <p style={{ margin: 0, color: "#0a9d4d", fontWeight: 800, fontSize: 14 }}>LAND3</p>
        <h1 style={{ margin: 0, fontSize: 24, lineHeight: 1.3 }}>플레이스 운영실</h1>
        <p style={{ margin: "0 0 12px", color: "#5b6676", fontSize: 15, lineHeight: 1.6 }}>
          로그인하면 내 사무소 기록과 광고 계정 키가 내 계정에만 저장됩니다. 쓰시는 계정 하나를 골라 주세요.
        </p>
        {providers.map(button)}
        {providers.length === 0 ? (
          <p role="status" style={{ margin: 0, color: "#5b6676", fontSize: 14, lineHeight: 1.6 }}>
            네이버·카카오·구글 로그인이 아직 준비 중입니다. 관리자는 아래로 로그인할 수 있습니다.
          </p>
        ) : null}
        {error ? (
          <p role="alert" style={{ margin: 0, color: "#c62828", fontSize: 14 }}>
            로그인하지 못했습니다. 잠시 뒤 다시 눌러 주세요.
          </p>
        ) : null}
        {/* 일반 로그인이 하나라도 준비되면 관리자용 버튼은 보이지 않게 합니다. */}
        {providers.length === 0 ? button("vercel") : null}
        <a href="/place-guide.html" style={{ color: "#0a9d4d", fontSize: 14, textAlign: "center" }}>
          사용설명서 보기
        </a>
        <nav aria-label="서비스 정책" style={{ display: "flex", justifyContent: "center", gap: 16, fontSize: 14 }}>
          <a href="/privacy.html">개인정보처리방침</a>
          <a href="/terms.html">서비스 이용약관</a>
        </nav>
      </div>
    </main>
  );
}
