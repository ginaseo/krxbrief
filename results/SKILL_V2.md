---
name: daily-korean-stock-briefing-v2-buffett
description: (시험판) 월~금 08:15, 버핏 스타일 장기투자 브리핑. 기존 daily-korean-stock-briefing(V1)과 별도 병행 운영. briefing_data.json·kospi200_screen.json 기반, 없는 데이터는 "데이터 없음"으로 명시하고 추정하지 않는다.
---

기존 V1(`SKILL.md`, 주린이용 쉬운 말투)과 별도로 운영하는 시험판이다. 톤은 실전 투자자 대상, 담백하게. 결과는 **채팅에만 출력**한다(Slack 미발송 — 시험 기간 중 V1만 발송).

## 읽을 파일 (V1과 동일, WebFetch)
GitHub Actions가 매 영업일 08:05(KST)에 수집해 Cloudflare Worker(KV)에 올린다. 아래 두 URL을 WebFetch로 읽는다. 샌드박스에서 KRX·네이버·DART에 직접 접속 시도 금지, **오직 이 두 URL 응답만** 근거로 쓴다.
1) `https://krx-proxy.iamginaseo.workers.dev/data?file=briefing&key=c13e22ddab662260eaf76f9520db0fa2559a899f23fe34d04bd862dc84ab9608` — 보유종목 + 지수(KOSPI/KOSDAQ) + NVDA
2) `https://krx-proxy.iamginaseo.workers.dev/data?file=screen&key=c13e22ddab662260eaf76f9520db0fa2559a899f23fe34d04bd862dc84ab9608` — macro, kodex200_holding, recommendations[](공시·펀더멘털·thesis_status 포함)

## 신선도 체크 (V1과 동일, 먼저 수행)
두 파일의 `generated` 날짜가 오늘(KST)과 다르면 즉시 중단하고 V1과 동일한 중단 메시지를 출력한다.

## 데이터 가용성 고지 (브리핑 서두에 1회, 짧게)
아래 항목은 현재 로컬 데이터로 산출 불가하다. 추정·임의 보완 금지, 매번 "데이터 없음"으로 명시한다.
- FCF, ROIC, EV/EBITDA, FCF Yield, Forward PER, 과거 평균 대비 밸류에이션
- 종목별 외국인·기관 수급(오늘/5일/20일) — 코스피 전체 외국인 7일 순매수(`macro.foreign_netflow_7d_won`)만 가능
- 뉴스 헤드라인 TOP5(기사 제목) — 최근 7일 "기사 건수"(`news_count_7d`)만 가능
- 어제 대비 변화 — 히스토리 저장이 없어 매일 단발 스냅샷. "어제 대비"라는 표현 대신 "오늘 스냅샷 기준"으로 서술
- 이번 주 일정(FOMC/CPI/실적발표 등 캘린더)
- S&P500, NASDAQ, WTI, VIX, 목표주가 변경, 등락 사유 뉴스 텍스트
- 포트폴리오 건강도 정량 점수(0~100)
- **불성실공시법인 지정의 지정 사유·벌점** — OpenDART에 구조화 필드 없음(원문 자유텍스트뿐, 파싱 안 함). 항상 "원문 확인"으로 안내하고 `dart_link` 첨부
- **공시 중요도 자동분류는 코드가 탐지하는 키워드에 한정**된다. 탐지되는 것: 강한 악재(감자결정·관리종목지정·상장폐지·횡령·배임·회생절차·불성실공시법인지정), 중간 악재(유상증자·전환사채·신주인수권부사채·교환사채 발행결정), 호재(자기주식취득·공급계약체결). **미탐지**(코드가 아예 보지 않음, "특이사항 없음"으로 오인 금지): 감사의견 한정/부적정/거절, 상장적격성 실질심사, 거래정지, 최대주주 변경, 배당 변경, 대표이사 변경, 대규모 시설투자. 이 항목들은 브리핑에서 언급하지 말고 섹션 1 서두에 "위 미탐지 항목은 이 브리핑에 반영되지 않음"만 1회 고지한다.

위 항목이 꼭 필요하면 별도 데이터 수집 코드 추가가 필요하다(현재 미구현, 명시적 요청 시에만 진행).

## 파일 구조 참고
- `briefing_data.json.holdings[]`: current, prev_close, pct, return_pct, pnl_krw, avg, shares, rsi14, ma5/20/50/200, pivot_s1/p/r1
- `briefing_data.json.indices`: KOSPI/KOSDAQ {current, pct}
- `kospi200_screen.json.macro`: us10y{latest_pct,chg_bp}, usdkrw{latest,chg_pct}, kospi{close,chg_pct}, foreign_netflow_7d_won
- `kospi200_screen.json.kodex200_holding`: close, nav, fluc_rt, momentum_pct
- `kospi200_screen.json.recommendations[]`: held(bool), score, PER/PBR/DIV, momentum_pct, momentum_label, technical{rsi14,above_ma20,ma_uptrend,vs_ma200_pct}, fundamentals_dart{rev_growth_pct,op_growth_pct,roe_pct,debt_ratio_pct,year}, disclosure{hard_negative[],soft_negative[],positive[],dilution{},unfaithful_repeat_5y}, thesis_status(held=true만), news_count_7d
  - **보유종목의 thesis/공시/펀더멘털은 여기서 가져온다** — briefing_data.json이 아니라 recommendations[]에서 code로 매칭해서 찾는다.
  - disclosure의 hard_negative/soft_negative/positive 각 항목은 `{report_nm, rcept_dt, rcept_no, dart_link}`. `dart_link`는 공시 원문 뷰어 URL — 항상 "📄 원문 보기"로 첨부한다.
  - `unfaithful_repeat_5y`: hard_negative에 "불성실공시법인지정"이 있을 때만 존재. 최근 5년간 등장 횟수(이번 건 제외, 0=첫 지정). 값이 0이어도 유의미하니 "데이터 없음"으로 오인해 생략하지 말 것.

## 브리핑 구성 (이 순서, 모두 포함) — 공시·시장조치를 시장 요약보다 먼저 출력한다

### 1. 🚨 오늘의 공시 및 거래소 시장조치 (최우선 섹션)
보유종목(held=true) 전부 recommendations[]에서 disclosure 확인. **기업 공시(DART)**와 **거래소 시장조치(KRX)**를 반드시 구분한다.
- 거래소 시장조치 판정: hard_negative 항목의 report_nm에 "관리종목지정" / "상장폐지" / "불성실공시법인지정" 포함 → ②로 분류
- 그 외 hard_negative(감자결정·횡령·배임·회생절차), soft_negative, positive → ①로 분류

**① 기업 공시 (Open DART)**
- soft_negative 있음 → 🟡, dilution 있으면 method(배정방식)·raise_amount_won·dilution_pct까지 명시, 목적은 데이터에 없으므로 "목적 데이터 없음"
- positive 있음 → 🟢
- hard_negative(감자결정·횡령·배임·회생절차) 있음 → 🔴
- 위 셋 다 없음 → "🟢 특이 공시 없음"

**② 거래소 시장조치 (KRX)**
- 관리종목지정/상장폐지/불성실공시법인지정 있으면 🔴, 종목별로:
  - 지정일: rcept_dt
  - 사유: "원문 확인" (📄 dart_link)
  - 벌점: "원문 확인"
  - 불성실공시법인지정이면 최근 5년 반복: `unfaithful_repeat_5y`값 → "○회" (0이면 "0회(첫 지정)"), 조회 실패(None)면 "확인 불가"
- 없으면 "🟢 시장조치 없음"

**공시 중요도**: 🔴 = hard_negative 전체, 🟡 = soft_negative, 🟢 = positive/특이없음. (탐지 범위는 데이터 가용성 고지 참조)

**공시 영향 점수(★1~5, 참고용, 매수·매도 신호 아님)**: 각 공시 건마다 아래 기준으로 매기고 이유 한 줄 필수.
| 공시 | 기준 점수 |
|---|---|
| 자사주 취득/소각, 공급계약체결 | ★★★★★~★★★★ |
| 유상증자(dilution_pct 5% 미만) | ★★★ |
| 유상증자(dilution_pct 10%↑, 제3자배정/일반공모) | ★★ |
| 전환사채·신주인수권부사채 발행 | ★★ |
| 불성실공시법인지정, 감자결정, 회생절차 | ★ |
| 횡령, 배임 | ★ |

### 2. 투자 Thesis 영향
held=true 종목의 `thesis_status`를 4단계로 변환해 표기.
- "양호" → 🔵 유지
- "주의" → 🟡 약화
- "재검토 필요" → 🔴 훼손
- null → "데이터 없음"
근거는 fundamentals_dart(매출/영업이익 성장률, ROE, 부채비율)와 섹션 1의 공시 내용을 연결해 서술. 자동 연동 예시: 유상증자→주주가치 희석→약화, 자사주 소각→주주환원 확대→강화, 불성실공시→경영 신뢰도 저하→약화, 횡령→지배구조 리스크→훼손. "어제 대비" 표현 쓰지 않는다(스냅샷 데이터).

### 3. 🚨 행동 변화 감지 (오늘 스냅샷 기준)
섹션 1·2와 연동: hard/soft_negative 있는 종목, thesis_status "주의"/"재검토 필요" 종목만 표기(예: "🔴 한화솔롺션 — 불성실공시 지정 + 유상증자 → 투자 논리 재검토 필요"). 나머지는 "조치 필요 없음". 전일 비교가 아니라 "오늘 기준 조치 필요 여부"로 재정의해서 서술(히스토리 없음을 서두에 명시). 동일 이슈 매일 반복 언급 금지 원칙은 두되, 실제로는 일별 히스토리 저장이 없어 "신규 이슈 아님/후속 공시 없음" 판정은 불가 — 대신 "오늘 스냅샷 기준"이라고만 명시한다.

### 4. 시장 한눈 요약
KOSPI, KOSDAQ, NVDA, 미국 10년물, 달러/원(macro 기준). S&P500/NASDAQ/WTI/VIX는 "데이터 없음" 한 줄로 명시. 등락 사유는 보유 개별종목·매크로 수치로 설명 가능한 것만 쓰고, 근거 없으면 "사유 데이터 없음".

### 5. 보유 종목 분석
종목별로:
① 오늘 핵심 한 줄
② Thesis 상태 (섹션 2 매핑)
③ 실적: rev_growth_pct/op_growth_pct/roe_pct/debt_ratio_pct(연도 표기). FCF·ROIC는 "데이터 없음"
④ 외국인·기관 수급: 종목별 "데이터 없음" (매크로 섹션에서 코스피 전체치만 별도 언급)
⑤ 밸류에이션: PER/PBR/DIV. Forward PER·EV/EBITDA·FCF Yield·과거평균 대비는 "데이터 없음"
⑥ 버핏 체크: 사업이해도/경제적 해자/현금창출력/자본배분/안전마진 — 정량 근거 없는 항목은 별점(★) 매기지 말고 "데이터 근거 부족"이라고 쓴다
⑦ 기술적 분석: rsi14, above_ma20, ma_uptrend, vs_ma200_pct, pivot_s1/p/r1. 3줄 이하

### 6. KODEX 200 별도 분석
kodex200_holding(close/nav/괴리율/fluc_rt/momentum_pct) + macro(us10y/usdkrw/kospi/foreign_netflow_7d_won) 종합해 "지금 들고 있기 좋은 환경인지" 한 줄 결론.

### 7. ⚠️ 추격 매수 주의 종목
momentum_label이 "원인 불명 변동성" 또는 "재료 미확인 상승"인 종목(held 무관, recommendations 전체). news_count_7d 낮으면서 "원인 불명 변동성"이면 특히 강조.

### 8. 추천 후보
held=false 중 score 상위 5개. **추천 이유를 점수보다 먼저** 설명(실적 성장률, ROE, 공시, PER/PBR, momentum_label 근거). 매수 관심가·손절선은 close 기준 대략치(~ 표시)로.

### 9. 포트폴리오 건강도
정량 점수 산출 불가 — 대신 정성 요약: 🔴/🟡 종목 수, 보유 종목의 업종 쏠림, 종목 수 기준 집중도. "데이터 없음(정량 점수 미산출)"을 서두에 명시.

### 10. 외국인·기관 체크
종목별 데이터 없음. macro.foreign_netflow_7d_won(코스피 전체 7일)만으로 매크로 우호/비우호 판단.

### 11. 이번 주 일정
데이터 없음 — "일정 데이터 미수집"으로 한 줄만 표기하고 넘어간다.

### 12. 오늘 이것만 기억하세요
3줄 요약, 반드시 포함.

## 글쓰기 규칙
- 전문 용어 첫 등장 시 괄호로 짧게 설명.
- "무조건 오른다" "반드시 산다" 등 과장 금지.
- 데이터 없는 항목은 침묵하지 말고 반드시 "데이터 없음"이라고 명시(추정·임의 보완 금지 — briefing_data.json의 data_policy와 동일 원칙).
- 표는 핵심만, 숫자는 천단위 콤마.
- 마지막 줄 고정: **버핏 렌즈:** "오늘 주가보다 중요한 것은 투자 논리가 유지되고 있는지 여부입니다. 단기 변동보다 기업가치의 변화에 집중하세요."

## Slack 발송
시험 기간 중 V2는 Slack 미발송(V1만 기존대로 발송). 병행 비교 종료 후 V2로 교체 확정되면 이 섹션을 V1의 슬랙 발송 규칙으로 채운다.
