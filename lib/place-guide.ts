// 네이버 플레이스 최적화 도구의 내용(체크리스트·광고 안내·주의사항).
// 화면 코드는 app/place/place-tool.tsx 에 있고, 여기 글만 고치면 화면에 그대로 반영됩니다.
// 현재 내용은 일반적인 플레이스 운영 원칙입니다. 특강 자료를 받으면 이 파일을 교체합니다.

export type CheckItem = {
  readonly id: string;
  readonly label: string;
  /** 중요도 1(보조) ~ 3(핵심). 점수 가중치로 씁니다. */
  readonly weight: 1 | 2 | 3;
  readonly tip: string;
};

export type CheckGroup = {
  readonly id: string;
  readonly title: string;
  readonly items: readonly CheckItem[];
};

export const CHECK_GROUPS: readonly CheckGroup[] = [
  {
    id: "basic",
    title: "기본 정보",
    items: [
      {
        id: "category",
        label: "업종(카테고리)이 실제 영업과 가장 가까운 것으로 설정돼 있다",
        weight: 3,
        tip: "스마트플레이스 > 업체정보에서 확인합니다. 업종이 어긋나면 해당 검색어에 아예 노출되지 않습니다.",
      },
      {
        id: "nap",
        label: "상호·주소·전화번호·영업시간·휴무일이 실제와 똑같다",
        weight: 3,
        tip: "명절·임시 휴무도 그때그때 고칩니다. 틀린 정보는 이탈과 나쁜 리뷰로 이어집니다.",
      },
      {
        id: "intro",
        label: "상세설명(소개글)에 지역·업종·강점을 넣어 충분히 썼다",
        weight: 3,
        tip: "첫 두세 줄에 '어디서 무엇을 하는 곳인지'를 씁니다. 키워드 나열이 아니라 문장으로 씁니다.",
      },
      {
        id: "directions",
        label: "찾아오는 길과 주차 안내를 적었다",
        weight: 2,
        tip: "가까운 역·출구·건물 특징·주차 가능 여부를 적습니다.",
      },
      {
        id: "links",
        label: "블로그·인스타그램·홈페이지 주소를 연결했다",
        weight: 1,
        tip: "운영 중인 채널만 연결합니다. 멈춘 채널은 오히려 신뢰를 떨어뜨립니다.",
      },
    ],
  },
  {
    id: "keyword",
    title: "키워드",
    items: [
      {
        id: "kw-five",
        label: "대표키워드 칸을 모두 채웠다",
        weight: 3,
        tip: "아래 '키워드 조합기'에서 만든 조합 중에서 고릅니다.",
      },
      {
        id: "kw-real",
        label: "대표키워드가 고객이 실제로 검색하는 '지역 + 업종' 말이다",
        weight: 3,
        tip: "상호나 '친절한' 같은 꾸밈말은 검색어가 아닙니다. 실제 취급하지 않는 지역·업종은 넣지 않습니다.",
      },
      {
        id: "kw-volume",
        label: "네이버 검색광고 키워드 도구로 월간 검색량을 확인했다",
        weight: 2,
        tip: "검색량이 너무 큰 말은 경쟁이 심합니다. 동 이름·역 이름이 붙은 세부 키워드부터 잡습니다.",
      },
      {
        id: "kw-menu",
        label: "메뉴·상품(서비스) 이름에 고객 검색어가 들어 있다",
        weight: 2,
        tip: "예: '상담' 대신 '아파트 매매 상담', '상가 임대 상담'처럼 구체적으로 적습니다.",
      },
    ],
  },
  {
    id: "media",
    title: "사진·영상",
    items: [
      {
        id: "photo-main",
        label: "대표사진을 외관·내부·서비스 장면으로 5장 이상 올렸다",
        weight: 3,
        tip: "첫 장은 목록에서 눈에 띄는 밝고 선명한 사진으로 합니다.",
      },
      {
        id: "photo-fresh",
        label: "최근 한 달 안에 사진을 새로 올렸다",
        weight: 2,
        tip: "꾸준한 업데이트는 '운영 중인 업체'라는 신호가 됩니다.",
      },
      {
        id: "video",
        label: "짧은 영상(클립)을 올렸다",
        weight: 1,
        tip: "사무실 소개나 동네 소개 30초 영상이면 충분합니다.",
      },
    ],
  },
  {
    id: "review",
    title: "리뷰",
    items: [
      {
        id: "review-ask",
        label: "방문·계약 고객에게 리뷰를 부탁하는 안내(QR·안내문)가 있다",
        weight: 3,
        tip: "실제 이용 고객에게만 부탁합니다. 대가를 주고 받는 리뷰는 표시 없이 올리면 안 됩니다.",
      },
      {
        id: "review-reply",
        label: "모든 리뷰에 답글을 달고 있다",
        weight: 3,
        tip: "답글에 지역·서비스 이름을 자연스럽게 넣으면 다음 고객이 읽을 정보가 됩니다.",
      },
      {
        id: "review-recent",
        label: "최근 2주 안에 새 리뷰가 있다",
        weight: 2,
        tip: "한꺼번에 몰아서 받기보다 꾸준히 쌓이는 편이 좋습니다.",
      },
      {
        id: "review-bad",
        label: "불만 리뷰에도 정중하게 답글을 달았다",
        weight: 1,
        tip: "변명보다 사과와 조치 내용을 짧게 씁니다. 다음 고객이 그 답글을 봅니다.",
      },
    ],
  },
  {
    id: "convert",
    title: "문의·예약 기능",
    items: [
      {
        id: "booking",
        label: "네이버 예약 또는 톡톡 상담을 켜 두었다",
        weight: 3,
        tip: "전화하기 부담스러운 고객이 바로 문의할 길을 열어 둡니다.",
      },
      {
        id: "news",
        label: "새소식을 주 1회 이상 올린다",
        weight: 2,
        tip: "신규 매물, 시세 변화, 휴무 안내처럼 짧은 글이면 됩니다.",
      },
      {
        id: "smartcall",
        label: "스마트콜을 연결했다",
        weight: 1,
        tip: "어느 경로로 전화가 왔는지 통계로 볼 수 있습니다.",
      },
      {
        id: "coupon",
        label: "쿠폰·이벤트를 걸어 두었다",
        weight: 1,
        tip: "업종에 맞지 않으면 건너뛰어도 됩니다.",
      },
    ],
  },
  {
    id: "inflow",
    title: "외부 유입·점검",
    items: [
      {
        id: "blog-map",
        label: "블로그 글마다 내 플레이스 지도를 첨부한다",
        weight: 2,
        tip: "글쓰기 창의 '장소' 버튼으로 내 업체를 넣습니다.",
      },
      {
        id: "stats",
        label: "스마트플레이스 통계를 주 1회 확인한다",
        weight: 2,
        tip: "유입 키워드, 전화·길찾기 수를 보고 대표키워드를 조정합니다.",
      },
      {
        id: "share",
        label: "명함·문자·인스타 프로필에 플레이스 링크를 넣었다",
        weight: 1,
        tip: "기존 고객이 쉽게 찾아와 저장·리뷰를 남길 수 있게 합니다.",
      },
    ],
  },
];

export type AdType = {
  readonly name: string;
  readonly billing: string;
  readonly where: string;
  readonly fit: string;
};

export const AD_TYPES: readonly AdType[] = [
  {
    name: "플레이스 광고 (검색광고 · 플레이스 유형)",
    billing: "클릭할 때만 과금(입찰가 방식)",
    where: "'지역 + 업종' 검색 결과의 플레이스 목록 위쪽 광고 자리",
    fit: "지금 찾고 있는 고객을 바로 잡고 싶을 때. 플레이스 정보를 먼저 채운 뒤 시작합니다.",
  },
  {
    name: "지역소상공인광고",
    billing: "노출될 때 과금(소액)",
    where: "내 가게 주변 지역 이용자가 보는 네이버 콘텐츠 지면",
    fit: "동네에 가게 이름을 알리고 싶을 때. 문의보다 인지도 목적입니다.",
  },
];

export const AD_STEPS: readonly string[] = [
  "위 진단 점수를 70점 이상으로 올린 뒤 광고를 시작합니다. 비어 있는 플레이스에 광고비를 쓰면 클릭만 나가고 문의가 없습니다.",
  "네이버 검색광고(searchad.naver.com)에 가입하고 '플레이스 유형' 캠페인을 만든 뒤 내 업체를 연결합니다.",
  "하루 예산을 작게 정해 1~2주 돌려 봅니다. 아래 계산기로 한 달 비용을 먼저 확인합니다.",
  "입찰가는 낮게 시작해 노출이 안 되면 조금씩 올립니다. 처음부터 높게 잡지 않습니다.",
  "주 1회 보고서에서 클릭 수·비용을, 스마트플레이스 통계에서 전화·톡톡 수를 함께 봅니다.",
  "문의 한 건당 비용이 감당할 수준이면 예산을 늘리고, 아니면 사진·소개글·리뷰를 먼저 손봅니다.",
];

export const WARNINGS: readonly string[] = [
  "가짜 리뷰, 리뷰 대행, 방문 없이 쓰는 영수증 리뷰는 네이버 제재(노출 제한·리뷰 삭제) 대상이고 표시광고법 위반이 될 수 있습니다.",
  "'트래픽'·'저장 수 늘리기' 같은 순위 조작 상품은 쓰지 않습니다. 적발되면 플레이스가 검색에서 빠질 수 있습니다.",
  "대표키워드·소개글에 실제로 취급하지 않는 지역이나 업종을 넣지 않습니다.",
  "'상위노출 보장' 대행 계약은 보장 조건과 환불 조항을 꼭 확인합니다. 순위는 누구도 보장할 수 없습니다.",
  "중개업은 표시·광고 규정(중개사무소 명칭·등록번호 표시 등)을 플레이스와 광고 문구에도 지켜야 합니다.",
];

export const WEEKLY_ROUTINE: readonly string[] = [
  "월: 지난주 통계 확인(유입 키워드, 전화·길찾기·톡톡 수)",
  "화: 새 사진 2~3장 올리기",
  "수: 새소식 1건 올리기",
  "목: 블로그 글 1편 + 플레이스 지도 첨부",
  "금: 이번 주 리뷰에 모두 답글 달기",
];
