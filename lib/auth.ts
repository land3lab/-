import { betterAuth } from "better-auth";

const SESSION_MAX_AGE_SECONDS = 8 * 60 * 60;
const DEVELOPMENT_ALLOWED_HOSTS = ["localhost:*", "127.0.0.1:*"];

function getAllowedHosts(): string[] {
  if (process.env.NODE_ENV === "development") {
    return DEVELOPMENT_ALLOWED_HOSTS;
  }
  const deploymentHosts = [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ].filter((host): host is string => Boolean(host));
  if (deploymentHosts.length === 0) {
    throw new Error("No trusted deployment hosts are configured");
  }
  return Array.from(new Set(deploymentHosts));
}

function requireEnvironmentVariable(name: string): string {
  const value = process.env[name];
  if (value) return value;
  if (process.env.NODE_ENV === "development") return `development-${name}`;
  throw new Error(`Missing required environment variable: ${name}`);
}

function optionalEnvironmentVariable(name: string): string | undefined {
  return process.env[name] || undefined;
}

// 플레이스 운영실 로그인: 구글·카카오·네이버 중 키가 등록된 것만 켭니다.
// 카카오·네이버는 이메일 제공이 선택 항목이라, 회원번호로 만든 내부 주소를 계정 구분값으로 씁니다.
// (다른 서비스에 같은 이메일로 가입한 사람이 남의 기록을 열 수 없게 하는 목적도 있습니다.)
// 구글 로그인은 구글 앱 게시 전까지 꺼 둡니다. 다시 켜려면 GOOGLE_LOGIN_ENABLED=1 을 등록합니다.
const googleOn = optionalEnvironmentVariable("GOOGLE_LOGIN_ENABLED") === "1";
const googleId = googleOn ? optionalEnvironmentVariable("GOOGLE_CLIENT_ID") : undefined;
const googleSecret = googleOn ? optionalEnvironmentVariable("GOOGLE_CLIENT_SECRET") : undefined;
const kakaoId = optionalEnvironmentVariable("KAKAO_CLIENT_ID");
const kakaoSecret = optionalEnvironmentVariable("KAKAO_CLIENT_SECRET");
// 네이버 로그인은 네이버 검수 승인 전까지 꺼 둡니다. 다시 켜려면 NAVER_LOGIN_ENABLED=1 을 등록합니다.
const naverOn = optionalEnvironmentVariable("NAVER_LOGIN_ENABLED") === "1";
const naverId = naverOn ? optionalEnvironmentVariable("NAVER_CLIENT_ID") : undefined;
const naverSecret = naverOn ? optionalEnvironmentVariable("NAVER_CLIENT_SECRET") : undefined;

export type PlaceLoginProvider = "naver" | "kakao" | "google";

/** 로그인 화면에 보여 줄 버튼 목록. */
export const placeLoginProviders: readonly PlaceLoginProvider[] = [
  ...(naverId && naverSecret ? (["naver"] as const) : []),
  ...(kakaoId && kakaoSecret ? (["kakao"] as const) : []),
  ...(googleId && googleSecret ? (["google"] as const) : []),
];

export const auth = betterAuth({
  baseURL: {
    allowedHosts: getAllowedHosts(),
    protocol: process.env.NODE_ENV === "development" ? "auto" : "https",
  },
  secret: requireEnvironmentVariable("BETTER_AUTH_SECRET"),
  session: {
    expiresIn: SESSION_MAX_AGE_SECONDS,
    disableSessionRefresh: true,
    cookieCache: {
      enabled: true,
      maxAge: SESSION_MAX_AGE_SECONDS,
      refreshCache: false,
      strategy: "jwe",
    },
  },
  socialProviders: {
    vercel: {
      clientId: requireEnvironmentVariable("VERCEL_APP_CLIENT_ID"),
      clientSecret: requireEnvironmentVariable("VERCEL_APP_CLIENT_SECRET"),
    },
    ...(googleId && googleSecret ? { google: { clientId: googleId, clientSecret: googleSecret } } : {}),
    ...(kakaoId && kakaoSecret
      ? {
          kakao: {
            clientId: kakaoId,
            clientSecret: kakaoSecret,
            disableDefaultScope: true,
            scope: ["profile_nickname"],
            mapProfileToUser: (profile: { id: number | string }) => ({
              email: `kakao-${profile.id}@login.land3.invalid`,
              emailVerified: true,
            }),
          },
        }
      : {}),
    ...(naverId && naverSecret
      ? {
          naver: {
            clientId: naverId,
            clientSecret: naverSecret,
            mapProfileToUser: (profile: { response?: { id?: string } }) => ({
              email: `naver-${profile.response?.id}@login.land3.invalid`,
              emailVerified: true,
            }),
          },
        }
      : {}),
  },
});
