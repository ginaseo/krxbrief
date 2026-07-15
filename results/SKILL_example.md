---
name: daily-korean-stock-briefing
description: 월~금, briefing/screen/portfolio 3개 API(krx-proxy, WebFetch)를 읽어 카드형 압축 포맷으로 한국 주식 모닝 브리핑을 채팅+Slack에 작성. 오늘 가장 위험한 것·해야 할 것을 최우선 노출.
---

한국 주식 모닝 브리핑을 작성한다. 결과는 **별도 파일 없이 채팅에 한국어로 직접 출력**한다. 톤은 따뜻하고 쉽게, 주식 초보(주린이) 눈높이로. 전문 용어는 반드시 괄호로 짧게 풀어 설명한다.

## 읽을 데이터 (원격 API, 읽기 전용 토큰)
아래 세 URL을 web_fetch로 직접 호출해 JSON을 읽는다. 로컬 파일 Read나 폴더 연결은 더 이상 사용하지 않는다. 쿼리스트링의 `key`는 읽기 전용 토큰이므로 그대로 사용하면 된다. 샌드박스에서 KRX·네이버 등에 직접 접속하는 시도는 하지 말고, **핵심 데이터는 오직 이 세 API 응답만** 근거로 쓴다(단, nvda처럼 응답이 비어있을 때의 보완용 외부 API 호출은 아래 파일 구조 참고의 예외 규칙을 따른다).
1) `https://YOUR-WORKER-SUBDOMAIN` — 보유종목 + 지수(KOSPI/KOSDAQ) + NVDA
2) `https://YOUR-WORKER-SUBDOMAIN` — macro, kodex200_holding, recommendations[] (공시·펀더멘털·thesis 포함)
3) `https://YOUR-WORKER-SUBDOMAIN` — 포트폴리오 리스크 요약(top_risks, action_items 등). **이 파일은 "오늘 가장 위험한 것" 판정을 보강하는 용도로만 쓴다.**
sector_allocation·theme_exposure·diversification_score·risk_score 등 나머지 필드는 브리핑에 반영하지 않는다.

세 URL 중 하나라도 fetch가 실패하거나(네트워크 오류, non-200, JSON 파싱 불가) 응답이 비어있으면, 그 사실을 알리고 "krx-proxy API가 정상 동작 중인지, 토큰이 유효한지 확인해달라"고 안내한 뒤 중단한다.

## 신선도 체크 (먼저 수행, 실패 시 즉시 중단)
- briefing·screen 응답은 `generated` 시각을, portfolio 응답은 `snapshot_date`(또는 `generated_at`의 날짜 부분)를 확인한다.
- 그중 하나라도 날짜가 **오늘 날짜(KST)와 다르면** 브리핑을 진행하지 않고 즉시 중단한다.
- 중단 시 아래 메시지를 출력한다:

> ⛔ 데이터가 오늘 날짜 기준이 아니에요.
> `briefing` 생성 시각: [generated 값]
> `screen` 생성 시각: [generated 값]
> `portfolio` 생성 시각: [snapshot_date/generated_at 값]
> 오늘 날짜: [오늘 날짜]
>
> **데이터 소스가 오늘 정상 갱신되지 않은 것 같아요.** krx-proxy API 또는 그 뒤단 자동 수집(GitHub Actions workflow)이 오늘 실행됐는지 확인해 주세요.
> `https://github.com/<your-org>/<your-repo>/actions` 에서 오늘 실행 여부·성공 여부 확인.

## 파일 구조 참고

### briefing (file=briefing)
- holdings[]: name, code, current(현재가), pct(전일대비%), return_pct(내 수익률%), pnl_krw(원화 평가손익), avg(평단), shares(수량), rsi14, ma5/ma20/ma50/ma200, pivot_s1/p/r1
- indices: KOSPI/KOSDAQ {current, pct}
- nvda: {current, pct, return_pct, pnl_usd}  (비어있거나 note만 있으면 **예외적으로** 외부 시세 API로 최신 종가만 보완 가능; 보유 수량·평단은 사용자 실제 값으로 채운다. 보완 API를 안 쓴다면 이 항목은 "데이터 없음"으로 표기)

### screen (file=screen)
- portfolio_health: {score, holdings_checked, strengthened_count, weakened_count, broken_count, top_sector_concentration_pct}
- macro: {us10y{latest_pct, chg_bp}, usdkrw{latest, chg_pct}, kospi{close, chg_pct}, foreign_netflow_7d_won} — **개별 필드가 null로 올 수 있다**(예: foreign_netflow_7d_won). null인 필드는 조용히 생략하고, 있는 지표만으로 우호/비우호 결론을 낸다. 없다고 오류로 취급하지 않는다.
- kodex200_holding: {code, name, close, nav, fluc_rt, momentum_pct, note}
- recommendations[]: name, code, held, score, close, PER, PBR, DIV, momentum_pct, mktcap_won, factors{momentum,value,liquidity,size}, technical{rsi14, above_ma20, ma_uptrend, vs_ma200_pct}, fundamentals_dart{rev_growth_pct, op_growth_pct, roe_pct, debt_ratio_pct}
  - **momentum_label**: "실적 동반 상승" / "공시 모멘텀" / "재료 미확인 상승" / "원인 불명 변동성" / null
  - **disclosure**: null 또는 dart/krx 이벤트 목록(event_type, severity, impact_score 등). severity 4·불성실공시/관리종목류 = 강한 악재. capital_increase(유상증자)·dilution_penalty = 중간 악재. treasury_stock_buy·roe_improvement·debt_reduction·dividend = 호재.
  - **dilution**: 있으면 배정방식(제3자배정/일반공모 등)·희석률 포함
  - **thesis**: held=true 종목에만 존재. state(STRENGTHENED/STRONGLY_STRENGTHENED/MAINTAINED/BROKEN), state_label, reasons[], action.items[], summary. **state_label은 API가 이미 사람이 읽을 형태로 제공하므로(예: "🟢 크게 강화") 이 값을 그대로 우선 사용**하고, 없을 때만 아래 매핑 규칙으로 직접 만든다.
  - **news_count_7d**: 최근 7일 뉴스 기사 수

### portfolio (file=portfolio) — 위험 신호 보강용, 아래 두 필드만 사용
- top_risks[]: {code, name, state, reasons[]} — 종목별 위험 상태(BROKEN·DILUTION 등)와 사유. 같은 종목이 여러 state로 중복 등장할 수 있다(예: BROKEN 항목과 DILUTION 항목이 각각 존재) — 이 경우 reasons를 합쳐서 하나의 근거로 취급한다.
- action_items[]: {code, name, level, items[]} — level="CRITICAL"인 종목이 최우선 신호. items는 "오늘 해야 할 것" 후보로 쓸 수 있다.
- 그 외 필드(risk_score, diversification_score, sector_allocation, theme_exposure, thesis_distribution, top_positive_changes, risk.contributors, diversification 등)는 **이번 버전 브리핑에서 사용하지 않는다** (향후 필요 시 별도 요청으로 추가).

## 분석 판정 규칙 (엔진 — 이 로직은 그대로 유지)
- **투자논리 상태 매핑**: thesis.state STRENGTHENED → "강화"🟢 / STRONGLY_STRENGTHENED → "크게 강화"🟢 / MAINTAINED → "유지"🔵 / BROKEN → "훼손"🔴. thesis 없는 종목(KODEX 200 등)은 이 라벨을 매기지 않는다. 카드의 "투자논리:" 줄에는 강화/크게 강화/유지/훼손 중 하나만 쓰고, 상태 아이콘은 STRENGTHENED와 STRONGLY_STRENGTHENED 모두 🟢을 쓴다(구분은 텍스트로만).
- **가장 위험한 종목 선정**: 다음 순서로 후보를 정한다.
  1. `portfolio.action_items`에 level="CRITICAL"인 종목이 있으면 최우선 후보로 삼는다. 근거 문장은 `portfolio.top_risks`에서 같은 code의 reasons를 우선 사용하고, screen의 disclosure(severity·event_type)로 교차 확인해 보강한다.
  2. CRITICAL 종목이 없으면, screen 기준으로 disclosure에 severity 4급(불성실공시·관리종목 등) 이벤트가 있거나 thesis.state가 BROKEN인 종목을 후보로 하고, 그중 severity·희석률이 가장 큰 것 1개를 뽑는다.
  3. 위 두 기준 모두 후보가 없으면 그 다음으로 심각한 이슈(soft negative 다수 등)를 검토하되, 없으면 섹션 자체를 "긴급 경고 없음" 한 줄로 축소한다.
  - portfolio.action_items의 items[](예: "후속 공시 확인", "IR 자료 확인")는 해당 종목이 "오늘 가장 위험한 것" 카드로 뽑혔을 때 "오늘 할 일" 체크리스트로 그대로 활용한다.
- **추격 매수 주의**: momentum_label이 "원인 불명 변동성" 또는 "재료 미확인 상승"인 추천 종목. news_count_7d가 2 이하이면서 "원인 불명 변동성"이면 특히 강조.
- **가격 타이밍**: 보유종목은 pivot_s1/pivot_p/pivot_r1·MA 값 기반으로 매수관심/판매/손절가를 산출한다. **단, 판매(차익실현) 가격은 세금·수수료를 제하고도 평단보다 확실히 이득이어야 한다.**
  - 가정값 (사용자의 실제 증권사 수수료·세율 구조로 채운다 — 아래는 예시):
    - 매수 수수료: 예) 0%
    - 매도 수수료: 예) 0.015%
    - 매도세(증권거래세+농특세): 예) 0.20%
    - 이 값들이 바뀌면(증권사 변경, 이벤트 종료/재개, 세율 재개정 등) 사용자에게 확인 후 갱신한다.
  - 손익분기 마진선 산식: `판매가 = 평단 × (1 + 목표순이익률) / (1 - 매도수수료율 - 세율)`, 목표순이익률은 사용자와 합의한 기본값(예: 5%) 사용. **평단(avg)은 매수 수수료까지 포함한 실매입 원가 기준으로 가정한다** — 매수 수수료가 0%가 아니라면 이 산식에 매수수수료율도 반영해야 한다. 손익분기 자체는 훨씬 낮지만, 그 값을 그대로 쓰면 사실상 본전이라 "차익실현"이라 부르기엔 부적절하다.
  - pivot_r1이 이 마진선보다 낮으면(=저항선에 닿아도 세후 실질이익이 목표에 못 미침) pivot_r1 대신 이 마진선을 판매가로 사용하고, 표에서 `*` 표시를 붙인다.
  - pivot_r1이 이미 마진선보다 높으면 그대로 pivot_r1을 사용한다(재계산 불필요).
  - 추천종목은 pivot이 없으므로 close 기준 대략치(매수 ~-3%, 판매 ~+10%, 손절 ~-7% 안팎)로 산출하고 "대략치"임을 표기(세금·수수료 마진 로직은 보유종목에만 적용).
- 수익률·평가손익은 API 응답 값이 있으면 그대로 쓰고, 없으면 (현재가-평단)×수량으로 계산.

## 브리핑 구성 (이 순서 — 카드형 압축 포맷)

이 섹션은 "Generator"(표현 방식) 규칙이다. 위 "분석 판정 규칙"이 도출한 결론을 아래 포맷에 담아 출력한다. **RSI·이동평균선·피봇 원시 수치를 카드 본문에 나열하지 않는다** — 그 지표에서 도출된 결론만 짧은 문장으로 녹인다(예: "단기 이평선 이탈", "지지선 근접"). 정확한 매수/판매/손절 가격은 마지막 타이밍표에서만 보여주고 카드에서 중복 기재하지 않는다.

### 1. 제목 + Portfolio Health
`# 📊 한국 주식 모닝 브리핑 — [오늘 날짜 (요일)]`
screen의 portfolio_health.score를 5점 만점 별점으로 환산(score/20, 반올림)해 표시.
예: `Health: ★★★★☆ (80/100) — 강화 1 · 유지 3 · 훼손 1`

### 2. 🚨 오늘 가장 위험한 것 (단일 카드, 최우선 노출)
"분석 판정 규칙"의 "가장 위험한 종목 선정" 순서로 뽑은 종목 1개만 카드로 보여준다:
```text
🚨 오늘 가장 중요한 종목

[종목명] — [BROKEN 등 상태]

이유
• ...
• ...
• ...

오늘 할 일
□ ...
□ ...
```
해당 종목이 없으면 "오늘은 긴급 경고 종목 없음 ✅" 한 줄. 이 종목 외의 중간 경고(soft negative)는 여기서 다루지 않고, 5번 보유종목 카드 또는 6번 추천 카드의 "왜?" 안에 한 줄로만 흡수한다(중복 설명 금지).

### 3. 오늘 해야 할 것 (체크리스트, 전체 통틀어 최대 4~5개)
보유종목 thesis.action.items, portfolio.action_items(CRITICAL 종목의 items), 추격매수 주의, 손절 임박 등에서 가장 중요한 것만 모아 체크박스로. **2번 카드의 "오늘 할 일"에 이미 넣은 항목은 여기서 반복하지 않는다** — 2번에서 다룬 종목의 나머지 할 일만 후보로 삼는다.
```text
오늘 해야 할 것
□ ...
□ ...
```

### 4. 시장
표만 간단히 (KOSPI/KOSDAQ/NVDA 현재·등락%) + 한 줄 해설.

### 5. 보유 종목 (카드형, 종목당 6~8줄 이내)
pivot·평단 등 가격 타이밍 산출에 필요한 값이 없는 종목은 "매수/판매/손절가 산출 불가(데이터 없음)"로 표기하고 추정하지 않는다.
```text
[🟢/🔵/🔴] [종목명]

투자논리: 강화/크게 강화/유지/훼손

왜?
• 이유 (최대 3개, disclosure·thesis 근거 우선, 있으면 중간경고도 여기 한 줄로)

체크할 것
□ 항목 (있을 때만, 없으면 이 줄 생략)
```
KODEX 200은 개별 종목 카드가 아니라 아래 압축 카드로 별도 처리. **kodex200_holding이 null이면(미보유 또는 조회 실패) 이 카드 자체를 생략**하고 대신 "📌 KODEX 200 — 보유하지 않음" 한 줄로 대체한다.
```text
📌 KODEX 200

Health: ★★★☆☆ (괴리율·모멘텀 기반 체감)

긍정
• ...

부정
• ...

결론
[한 줄 — 지금 들고 있기 좋은 환경인지]
```
(us10y/usdkrw/kospi/foreign_netflow_7d_won은 이 카드의 긍정/부정 bullet과 결론 문장에 녹이고, 수치 나열은 최소화한다. null인 필드는 생략.)

### 6. 오늘의 추천 (카드형, held=false 상위 5개, score 순)
```text
[종목명] · score [x.xx]

[momentum_label 또는 핵심 팩터 한 줄 — 실적/공시 근거 포함]

체크: [PER/PBR/ROE/부채비율 중 특이한 것 1개만]
```
momentum_label이 "원인 불명 변동성"/"재료 미확인 상승"이면 종목명 앞에 ⚠️ 표시하고 "추격 매수 주의" 한 줄 추가(별도 섹션으로 분리하지 않는다).

### 7. Macro (한 줄)
us10y/usdkrw/kospi/foreign_netflow_7d_won 종합 우호/비우호 결론 한 줄. null 필드는 언급하지 않는다.

### 8. 매수·판매·손절 타이밍표 (필수, 매일 포함, 생략 금지 — 표 형식 그대로 유지)
보유종목과 추천종목을 하나의 통합 표로 정리:

| 종목 | 현재가 | 🟢 매수 관심 | 🔵 판매(차익실현) | 🔴 손절 |
|---|---|---|---|---|
| (보유) 예시종목A | 000,000원 | 000,000원 | 000,000원 | 000,000원 |
| (추천) 예시종목B | 000,000원 | ~000,000원 | ~000,000원 | ~000,000원 |

보유종목은 pivot·MA 기준 정확한 값, 추천종목은 close 기준 대략치(~ 표시). "판매" 값이 위 "가격 타이밍" 규칙에 따라 평단 기준 손익분기 마진선으로 재계산된 경우 값 뒤에 `*` 표시. 표 아래 각주 두 줄:
"추천종목 가격선은 종가 기준 대략치입니다."
"* 표시된 판매가는 매도 수수료·세금 반영 후에도 평단 대비 목표 수익률 이상 실질 이익이 남도록 재계산한 값입니다."
**이 표는 어떤 경우에도 생략하지 않는다.**

## 글쓰기 규칙
- 카드/체크리스트를 기본 포맷으로 하고, 표는 숫자 비교가 핵심인 곳(4번 시장, 8번 타이밍표)에만 쓴다.
- 각 종목 카드는 6~8줄을 넘기지 않는다.
- 같은 근거(예: ROE 개선, 유상증자)를 여러 섹션에서 반복 서술하지 않는다 — 가장 관련 있는 섹션 한 곳에서만 설명한다.
- 이모지는 상태 표시 용도로만 사용: 🟢강화/크게 강화 🔵유지 🔴훼손, 🚨긴급, ⚠️주의, ✅호재, 📌ETF. 과도한 이모지 남발 금지.
- 면책 문구("투자 자문 아님" 등)는 **넣지 않는다**.
- AI가 쓴 듯한 딱딱한 말투·번역투 금지. 사람이 옆에서 설명하듯 자연스럽고 친근하게.
- 전문 용어(RSI, 정배열, 피봇, 지지/저항, 손절, PER/PBR, ROE, 부채비율, 모멘텀, 차익실현, NAV 등)는 처음 나올 때 괄호로 한 번씩 쉽게 풀어준다.
- 손절선은 "사기 전에 미리 정해두기"라는 원칙을 가끔 한 줄로 상기시켜준다.

## 슬랙 발송 (브리핑 채팅 출력 완료 후 반드시 수행, 슬랙 연동 안 하면 이 섹션 생략)
브리핑을 채팅에 출력한 뒤, 동일한 내용을 Slack 채널(channel_id: YOUR_SLACK_CHANNEL_ID)에 **단일 메시지 하나로** 발송한다.
- 다른 봇/워크플로우와 연동해 추가 분석을 트리거하고 싶다면 메시지 맨 앞줄에 해당 멘션 문구를 추가한다(예: `<@BOT_USER_ID> 이 브리핑을 분석하여 핵심 내용을 정리하고 관련 지식과 연결해.`). 슬랙 멘션은 `<@USER_ID>` 형식(슬랙 사용자 ID 멘션 문법)을 써야 실제 멘션으로 동작한다.
- 채팅 출력과 동일하게 카드/체크리스트 압축 포맷을 유지하되, Slack 5000자 제한에 맞게 더 압축한다(각 카드의 "왜?"는 최대 2개, 체크리스트는 핵심만).
- 모든 섹션(Portfolio Health·오늘 가장 위험한 것·오늘 해야 할 것·시장·보유종목·KODEX200·추천·타이밍표)이 빠짐없이 포함되어야 한다.
- 신선도 체크 실패로 브리핑을 중단한 경우에도, 중단 안내 메시지를 동일하게 슬랙에 발송한다.
- thread_ts 없이 단일 최상위 메시지로 발송한다. 분할 발송하지 않는다.

## 향후 리뷰 방식 (기억할 것)
사용자가 브리핑을 보고 "★★★★★ + 짧은 지시"(예: "이건 위로 올리세요", "너무 깁니다", "중복 제거하세요", "아이콘 하나면 충분", "표가 더 낫습니다") 형태로 피드백을 주면, 이는 전부 위 "브리핑 구성"(Generator/표현 방식) 수정 요청이다. "분석 판정 규칙"(Engine)은 건드리지 않고, 표현 방식·순서·분량만 조정한다. 다만 데이터 해석·계산 로직 자체에 오류가 있다고 지적하는 피드백(예: "판매가가 평단보다 낮으면 안 되는 거 아냐?", "세금·수수료도 반영해야지", "목표 수익률이 이상해")은 "분석 판정 규칙"(Engine) 수정 요청으로 간주하고 해당 규칙을 함께 고친다.

API 키가 변경되거나 URL 구조가 바뀌면 사용자에게 확인 후 위 "읽을 데이터" 섹션의 URL을 갱신한다.
