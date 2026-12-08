"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AD_STEPS,
  AD_TYPES,
  CHECK_GROUPS,
  WARNINGS,
  WEEKLY_ROUTINE,
} from "@/lib/place-guide";

const STORAGE_KEY = "place-tool-v1";

type Saved = {
  checked: string[];
  regions: string;
  trades: string;
  features: string;
  dailyBudget: string;
  cpc: string;
  inquiryRate: string;
};

const DEFAULTS: Saved = {
  checked: [],
  regions: "",
  trades: "",
  features: "",
  dailyBudget: "10000",
  cpc: "500",
  inquiryRate: "5",
};

const ALL_ITEMS = CHECK_GROUPS.flatMap((group) =>
  group.items.map((item) => ({ ...item, group: group.title })),
);
const TOTAL_WEIGHT = ALL_ITEMS.reduce((sum, item) => sum + item.weight, 0);

function splitWords(text: string): string[] {
  return [...new Set(text.split(/[,\n]/).map((word) => word.trim()).filter(Boolean))];
}

function toNumber(text: string): number {
  const value = Number(text.replace(/[^\d.]/g, ""));
  return Number.isFinite(value) ? value : 0;
}

const won = (value: number) => `${Math.round(value).toLocaleString("ko-KR")}원`;

function Section({
  title,
  lead,
  children,
}: {
  readonly title: string;
  readonly lead?: string;
  readonly children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-card p-5 sm:p-6">
      <h2 className="font-semibold text-lg">{title}</h2>
      {lead ? <p className="mt-1 text-muted-foreground text-sm">{lead}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Field({
  label,
  hint,
  ...props
}: React.ComponentProps<typeof Input> & { readonly label: string; readonly hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="font-medium">{label}</span>
      <Input className="mt-1 bg-background" {...props} />
      {hint ? <span className="mt-1 block text-muted-foreground text-xs">{hint}</span> : null}
    </label>
  );
}

export function PlaceTool() {
  const [state, setState] = useState<Saved>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setState({ ...DEFAULTS, ...(JSON.parse(raw) as Partial<Saved>) });
    } catch {
      // 저장된 값이 깨졌으면 기본값으로 시작합니다.
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, loaded]);

  const set = <K extends keyof Saved>(key: K, value: Saved[K]) =>
    setState((prev) => ({ ...prev, [key]: value }));

  const checked = useMemo(() => new Set(state.checked), [state.checked]);
  const toggle = (id: string) =>
    set(
      "checked",
      checked.has(id) ? state.checked.filter((item) => item !== id) : [...state.checked, id],
    );

  const score = Math.round(
    (ALL_ITEMS.filter((item) => checked.has(item.id)).reduce((sum, item) => sum + item.weight, 0) /
      TOTAL_WEIGHT) *
      100,
  );
  const todo = ALL_ITEMS.filter((item) => !checked.has(item.id))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 5);
  const verdict =
    score >= 85
      ? "잘 갖춰져 있습니다. 주간 루틴으로 유지하고 광고로 넓혀 보세요."
      : score >= 70
        ? "기본은 됐습니다. 남은 핵심 항목을 채우면서 광고를 작게 시작해도 됩니다."
        : "아직 광고보다 플레이스 정보를 채우는 것이 먼저입니다.";

  const keywords = useMemo(() => {
    const regions = splitWords(state.regions);
    const trades = splitWords(state.trades);
    const features = splitWords(state.features);
    const core = regions.flatMap((region) => trades.map((trade) => `${region} ${trade}`));
    const detail = regions.flatMap((region) =>
      features.map((feature) => `${region} ${feature}`),
    );
    return { core, detail };
  }, [state.regions, state.trades, state.features]);

  const copyKeywords = async () => {
    await navigator.clipboard.writeText([...keywords.core, ...keywords.detail].join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const dailyBudget = toNumber(state.dailyBudget);
  const cpc = toNumber(state.cpc);
  const rate = toNumber(state.inquiryRate);
  const dailyClicks = cpc > 0 ? Math.floor(dailyBudget / cpc) : 0;
  const monthlyCost = dailyClicks * cpc * 30;
  const monthlyInquiries = (dailyClicks * 30 * rate) / 100;
  const costPerInquiry = monthlyInquiries > 0 ? monthlyCost / monthlyInquiries : 0;

  return (
    <main className="mx-auto max-w-3xl space-y-5 px-4 py-8 sm:py-12">
      <header>
        <Link className="text-muted-foreground text-sm hover:underline" href="/">
          ← 편집장 채팅으로
        </Link>
        <h1 className="mt-3 font-bold text-2xl sm:text-3xl">네이버 플레이스 최적화 도구</h1>
        <p className="mt-2 text-muted-foreground text-sm">
          내 플레이스를 점검하고, 대표키워드를 고르고, 광고 예산을 미리 계산합니다. 입력한 내용은
          이 기기에만 저장됩니다.
        </p>
      </header>

      <Section
        lead="해당하는 항목에 체크하세요. 핵심 항목일수록 점수가 큽니다."
        title="1. 플레이스 진단"
      >
        <div className="rounded-lg bg-muted p-4">
          <div className="flex items-baseline justify-between">
            <span className="font-medium text-sm">최적화 점수</span>
            <span className="font-bold text-3xl tabular-nums">
              {score}
              <span className="font-normal text-base text-muted-foreground"> / 100</span>
            </span>
          </div>
          <div
            aria-label="최적화 점수"
            aria-valuemax={100}
            aria-valuemin={0}
            aria-valuenow={score}
            className="mt-2 h-2 overflow-hidden rounded-full bg-background"
            role="progressbar"
          >
            <div
              className="h-full rounded-full bg-[#03c75a] transition-all"
              style={{ width: `${score}%` }}
            />
          </div>
          <p className="mt-2 text-sm">{verdict}</p>
        </div>

        {todo.length > 0 ? (
          <div className="mt-4">
            <h3 className="font-medium text-sm">먼저 할 일</h3>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
              {todo.map((item) => (
                <li key={item.id}>
                  {item.label}
                  <span className="text-muted-foreground"> · {item.group}</span>
                </li>
              ))}
            </ol>
          </div>
        ) : null}

        <div className="mt-5 space-y-5">
          {CHECK_GROUPS.map((group) => (
            <fieldset key={group.id}>
              <legend className="font-medium text-sm">{group.title}</legend>
              <ul className="mt-2 space-y-2">
                {group.items.map((item) => (
                  <li key={item.id}>
                    <label className="flex cursor-pointer gap-3 rounded-lg border bg-background p-3 has-checked:border-[#03c75a]">
                      <input
                        checked={checked.has(item.id)}
                        className="mt-0.5 size-4 shrink-0 accent-[#03c75a]"
                        onChange={() => toggle(item.id)}
                        type="checkbox"
                      />
                      <span className="text-sm">
                        <span className="font-medium">{item.label}</span>
                        {item.weight === 3 ? (
                          <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs">핵심</span>
                        ) : null}
                        <span className="mt-1 block text-muted-foreground">{item.tip}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          ))}
        </div>
      </Section>

      <Section
        lead="쉼표로 구분해 적으면 '지역 + 업종' 조합을 만들어 줍니다."
        title="2. 키워드 조합기"
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <Field
            hint="동·역·구 이름"
            label="지역"
            onChange={(event) => set("regions", event.target.value)}
            placeholder="예: 역삼동, 강남역"
            value={state.regions}
          />
          <Field
            hint="고객이 부르는 업종 이름"
            label="업종"
            onChange={(event) => set("trades", event.target.value)}
            placeholder="예: 부동산, 공인중개사"
            value={state.trades}
          />
          <Field
            hint="취급 상품·서비스"
            label="세부 서비스"
            onChange={(event) => set("features", event.target.value)}
            placeholder="예: 아파트 매매, 상가 임대"
            value={state.features}
          />
        </div>

        {keywords.core.length === 0 ? (
          <p className="mt-4 text-muted-foreground text-sm">
            지역과 업종을 적으면 조합이 여기에 나옵니다.
          </p>
        ) : (
          <div className="mt-4 space-y-3 text-sm">
            <div>
              <h3 className="font-medium">대표키워드 후보 (지역 + 업종)</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {keywords.core.map((keyword) => (
                  <li className="rounded-full border bg-background px-3 py-1" key={keyword}>
                    {keyword}
                  </li>
                ))}
              </ul>
            </div>
            {keywords.detail.length > 0 ? (
              <div>
                <h3 className="font-medium">세부 키워드 (소개글·메뉴·새소식에 사용)</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {keywords.detail.map((keyword) => (
                    <li className="rounded-full border bg-background px-3 py-1" key={keyword}>
                      {keyword}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={copyKeywords} size="sm" variant="outline">
                {copied ? "복사했습니다" : "전체 복사"}
              </Button>
              <a
                className="underline underline-offset-4"
                href="https://searchad.naver.com"
                rel="noreferrer"
                target="_blank"
              >
                검색광고 키워드 도구에서 검색량 확인
              </a>
            </div>
            <p className="text-muted-foreground">
              검색량을 확인한 뒤, 실제로 취급하는 것만 골라 스마트플레이스 대표키워드에
              등록하세요.
            </p>
          </div>
        )}
      </Section>

      <Section
        lead="광고는 플레이스 정보를 채운 뒤에 시작합니다."
        title="3. 플레이스 광고"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {AD_TYPES.map((ad) => (
            <div className="rounded-lg border bg-background p-4 text-sm" key={ad.name}>
              <h3 className="font-medium">{ad.name}</h3>
              <dl className="mt-2 space-y-1">
                <div>
                  <dt className="inline text-muted-foreground">과금: </dt>
                  <dd className="inline">{ad.billing}</dd>
                </div>
                <div>
                  <dt className="inline text-muted-foreground">노출: </dt>
                  <dd className="inline">{ad.where}</dd>
                </div>
                <div>
                  <dt className="inline text-muted-foreground">맞는 경우: </dt>
                  <dd className="inline">{ad.fit}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>

        <h3 className="mt-5 font-medium text-sm">시작 순서</h3>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
          {AD_STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>

        <h3 className="mt-5 font-medium text-sm">예산 계산기 (클릭 과금 광고)</h3>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          <Field
            inputMode="numeric"
            label="하루 예산 (원)"
            onChange={(event) => set("dailyBudget", event.target.value)}
            value={state.dailyBudget}
          />
          <Field
            hint="광고 보고서의 평균 클릭비용"
            inputMode="numeric"
            label="클릭당 비용 (원)"
            onChange={(event) => set("cpc", event.target.value)}
            value={state.cpc}
          />
          <Field
            hint="클릭 100번 중 전화·톡톡 수"
            inputMode="decimal"
            label="문의 전환율 (%)"
            onChange={(event) => set("inquiryRate", event.target.value)}
            value={state.inquiryRate}
          />
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {[
            ["하루 클릭", `${dailyClicks.toLocaleString("ko-KR")}회`],
            ["한 달 비용", won(monthlyCost)],
            ["한 달 문의", `약 ${monthlyInquiries.toFixed(1)}건`],
            ["문의 1건당", costPerInquiry > 0 ? won(costPerInquiry) : "-"],
          ].map(([label, value]) => (
            <div className="rounded-lg bg-muted p-3" key={label}>
              <dt className="text-muted-foreground text-xs">{label}</dt>
              <dd className="mt-1 font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-muted-foreground text-xs">
          입력한 값으로 계산한 예상치입니다. 실제 클릭비용과 전환율은 1~2주 운영한 뒤 보고서
          숫자로 바꿔 넣으세요. 부가세는 포함하지 않았습니다.
        </p>
      </Section>

      <Section title="4. 주간 루틴">
        <ul className="space-y-1 text-sm">
          {WEEKLY_ROUTINE.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Section>

      <Section title="5. 하면 안 되는 것">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {WARNINGS.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </Section>

      <footer className="flex flex-wrap items-center justify-between gap-3 pb-8 text-muted-foreground text-xs">
        <span>
          네이버 정책과 광고 상품은 바뀔 수 있습니다. 설정 전에 스마트플레이스·검색광고 공지를
          확인하세요.
        </span>
        <Button onClick={() => setState(DEFAULTS)} size="sm" variant="ghost">
          입력 초기화
        </Button>
      </footer>
    </main>
  );
}
