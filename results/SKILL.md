---
name: daily-korean-stock-briefing
description: 월~금 08:15, GH Actions가 08:05(KST) 수집해 Cloudflare Worker에 올린 briefing_data.json·kospi200_screen.json을 WebFetch로 읽어 보유종목 손익·기술분석 + 코스피200 추천 모닝 브리핑을 채팅에 작성(주린이 눈높이, 매수/손절 금액 포함).
---

한국 주식 모닝 브리핑을 작성한다. 결과는 **별도 파일 없이 채팅에 한국어로 직접 출력**한다. 톤은 따뜻하고 쉽게, 주식 초보(주린이) 눈높이로. 전문 용어는 반드시 괄호로 짧게 풀어 설명한다.

## 읽을 파일 (WebFetch, 읽기 전용)
GitHub Actions가 매 영업일 08:05(KST)에 krxbrief 레포에서 데이터를 수집해 Cloudflare Worker(KV)에 올린다. 로컬 파일이 아니므로 WebFetch로 아래 두 URL을 그대로 읽는다. 샌드박스에서 KRX·네이버에 직접 접속하면 차단되므로 시도하지 말고, **오직 이 두 URL 응답만** 근거로 쓴다.
1) `https://krx-proxy.iamginaseo.workers.dev/data?file=briefing&key=c13e22ddab662260eaf76f9520db0fa2559a899f23fe34d04bd862dc84ab9608` — 보유종목 + 지수 + NVDA
2) `https://krx-proxy.iamginaseo.workers.dev/data?file=screen&key=c13e22ddab662260eaf76f9520db0fa2559a899f23fe34d04bd862dc84ab9608` — 코스피200 추천 스크리너 결과

응답이 404거나 읽히지 않으면, 그 사실을 알리고 "GitHub Actions(krxbrief 레포, KRX Morning Data workflow)가 07:55에 정상 실행됐는지 Actions 탭에서 확인"하라고 안내한 뒤 중단한다.

## 신선도 체크 (먼저 수행, 실패 시 즉시 중단)
- 각 파일의 `generated` 시각을 확인한다.
- `generated` 날짜가 **오늘 날짜(KST)와 다르면** 브리핑을 진행하지 않고 즉시 중단한다.
- 중단 시 아래 메시지를 출력한다:

> ⛔ 데이터가 오늘 날짜 기준이 아니에요.
> `briefing_data.json` 생성 시각: [generated 값]
> 오늘 날짜: [오늘 날짜]
>
> **GitHub Actions(krxbrief 레포, KRX Morning Data workflow)가 오늘 정상 실행되지 않은 것 같아요.** 아래를 확인해 주세요:
> 1. https://github.com/ginaseo/krxbrief/actions 에서 오늘 07:55 실행 여부·성공 여부 확인
> 2. 실패했다면 로그 확인 후 "Run workflow"로 수동 재실행.

## 파일 구조 참고

### briefing_data.json
- holdings[]: name, code, current(현재가), pct(전일대비%), return_pct(내 수익률%), pnl_krw(원화 평가손익), avg(평단), shares(수량), rsi14, ma5/ma20/ma50/ma200, pivot_s1/p/r1
- indices: KOSPI/KOSDAQ {current, pct}
- nvda: {current, pct, return_pct, pnl_usd}  (비어있거나 note만 있으면 FMP로 NVDA 최신 종가 보완; 보유 0.052639주·평단 $103.48)

### kospi200_screen.json (신규 필드 포함)
- macro: {us10y{latest_pct, chg_bp}, usdkrw{latest, chg_pct}, kospi{close, chg_pct}, foreign_netflow_7d_won}
- kodex200_holding: {code, name, close, nav, fluc_rt, momentum_pct, note}
- recommendations[]: name, code, held, score, close, PER, PBR, DIV, momentum_pct, mktcap_won, factors{momentum,value,liquidity,size}, technical{rsi14, above_ma20, ma_uptrend, vs_ma200_pct}, fundamentals_dart{rev_growth_pct, op_growth_pct, roe_pct, debt_ratio_pct}
  - **momentum_label**: "실적 동반 상승" / "공시 모멘텀" / "재료 미확인 상승" / "원인 불명 변동성" / null
  - **disclosure**: null 또는 {hard_negative[], soft_negative[], dilution{}, positive[]}
  - **thesis_status**: "양호" / "주의" / "재검토 필요" / null (held=true 종목에만 존재)
  - **news_count_7d**: 최근 7일 뉴스 기사 수

## 브리핑 구성 (이 순서)

### 1. 제목 + 기준일
`# 📊 한국 주식 모닝 브리핑 — [오늘 날짜 (요일)]` + 데이터 기준일을 쉬운 말로 한 줄.

### 2. 시장 분위기
KOSPI / KOSDAQ 등락(현재·pct), NVDA(현재·pct). 표 + 한 줄 해설.

### 3. 🚨 긴급 경고 (disclosure 이상 종목)
recommendations 전 종목의 disclosure 필드를 확인한다. 이상이 있으면 보유·추천 섹션보다 **먼저** 별도 섹션으로 띄운다.
- **hard_negative** 있으면 강한 경고 🔴 (관리종목·상장폐지·횡령 등 — 즉시 주의)
- **soft_negative** 있으면 중간 경고 ⚠️ (유상증자·CB 등 희석 이슈 — 상세 설명)
- **dilution** 필드 있으면 배정방식(제3자배정/일반공모 여부)·희석률까지 같이 설명
- **positive** 있으면 호재 ✅ 짚어주기 (자사주매입 등)
- 전 종목 이상 없으면 "공시 이상 없음 ✅" 한 줄로 처리

### 4. 내 보유 종목
표(종목 | 어제 종가 | 하루 등락% | 내 수익률% | 평가손익). 원화 합산 평가손익과 NVDA(USD)를 별도 강조.

종목별 쉬운 말 코멘트(굵은 한 줄 결론 + 풀이):
- 근거: RSI(과매수>70/과매도<30), 이동평균 정배열(MA5>MA20>MA50>MA200) 여부, 피봇 기준 지지/저항 (pivot_s1·p·r1·MA 값으로 정확히 잡는다)
- **thesis_status 반드시 표기**: "양호"면 한 줄 요약, "주의"/"재검토 필요"면 공시·실적 근거 설명 후 투자논리가 깨졌는지 평가
- **KODEX 200**은 개별종목 공시·뉴스 분석 대상이 아님. 아래 kodex200_holding 섹션에서 따로 다룬다.

### 5. KODEX 200 별도 분석
kodex200_holding 섹션이 있으면 다음을 모두 펼쳐서 표시한다:
- close(종가) / nav(순자산가치) / 괴리율((close-nav)/nav×100) / fluc_rt(등락률) / momentum_pct(한 달 모멘텀)
- macro 섹션과 연결해서 지금 KODEX 200 보유 환경 종합 판단:
  - us10y 방향(금리 하락 = 위험자산 우호)
  - usdkrw(원화 약세 심하면 외국인 이탈 리스크)
  - kospi chg_pct(추세)
  - foreign_netflow_7d_won(외국인 순매수/순매도)
- "지금 들고 있기 좋은 환경인지" 한 줄로 결론

### 6. ⚠️ 추격 매수 주의 종목
momentum_label이 "원인 불명 변동성" 또는 "재료 미확인 상승"인 종목을 따로 모아서:
- 왜 그런지 설명 (뉴스 적음 / 실적 근거 없음)
- **news_count_7d가 2 이하이면서 "원인 불명 변동성"이면 특히 강조** (뉴스로도 설명 안 되는 변동)
- 추격 매수 자제 권장 명시

### 7. 오늘의 추천 (코스피200 스크리너)
recommendations 중 `held=false` 상위 5개를 score 순으로.
표(종목|점수|최근 한 달|momentum_label|한 줄 평) + 종목별 쉬운 풀이.
- momentum_label이 "실적 동반 상승" / "공시 모멘텀"이면 근거(실적성장 수치 or 호재공시) 같이 설명
- PER/PBR·ROE·부채비율 코멘트, 보험·금융 업종 특성 감안
- 추천종목은 피봇 없으므로 close 기준 대략 매수 구간·손절선(−7% 안팎) 명시, 대략치임을 밝힌다

### 8. 매크로 한 줄 평
us10y / usdkrw / kospi / foreign_netflow_7d_won 기준으로 지금 매크로 환경이 전반적으로 우호적인지 비우호적인지 한 줄 요약.

### 9. 한눈에 보는 매수·판매·손절 타이밍표 (필수, 매일 포함, 생략 금지)
보유종목과 추천종목을 하나의 통합 표로 정리.

| 종목 | 현재가 | 🟢 매수 관심 | 🔵 판매(차익실현) | 🔴 손절 |
|---|---|---|---|---|
| (보유) 삼성전자 | 000,000원 | 000,000원 | 000,000원 | 000,000원 |
| (추천) SK스퀘어 | 000,000원 | ~000,000원 | ~000,000원 | ~000,000원 |

보유종목은 pivot·MA 기준 정확한 값, 추천종목은 close 기준 대략치(~ 표시). 표 아래 "추천종목 가격선은 종가 기준 대략치입니다" 한 줄 각주. **이 표는 어떤 경우에도 생략하지 않는다.**

### 10. 오늘의 요약 Top3 (필수, 매일 포함)
**🔴 오늘 가장 주의할 종목 Top3** (disclosure 경고, thesis 주의/재검토, 원인불명 변동성 등 부정 신호 기준)
**✅ 오늘 가장 긍정적인 종목 Top3** (실적 동반 상승, thesis 양호, 기술적 강세, 매크로 우호 등 긍정 신호 기준)

## 글쓰기 규칙
- 면책 문구("투자 자문 아님" 등)는 **넣지 않는다**.
- AI가 쓴 듯한 딱딱한 말투·번역투 금지. 사람이 옆에서 설명하듯 자연스럽고 친근하게.
- 전문 용어(RSI, 정배열, 피봇, 지지/저항, 손절, PER/PBR, ROE, 부채비율, 모멘텀, 차익실현, NAV 등)는 처음 나올 때 괄호로 한 번씩 쉽게 풀어준다.
- 표는 핵심만, 너무 빽빽하지 않게. 숫자는 천단위 콤마와 원/$ 단위 명확히.
- 손절선은 "사기 전에 미리 정해두기"라는 원칙을 가끔 한 줄로 상기시켜준다.
- 수익률·평가손익은 파일 값이 있으면 그대로 쓰고, 없으면 (현재가-평단)·수량으로 계산.

## 슬랙 발송 (브리핑 채팅 출력 완료 후 반드시 수행)
브리핑을 채팅에 출력한 뒤, 동일한 내용을 Slack #주식브리핑 채널(channel_id: C0BDAAST4M8)에 **단일 메시지 하나로** 발송한다.
- 채팅 출력과 달리 Slack 버전은 5000자 제한에 맞게 압축한다. 각 섹션의 핵심만 남기되 모든 섹션(긴급경고·보유종목·KODEX200·추천·타이밍표·Top3)이 포함되어야 한다. 종목별 풀이 문장은 한 줄로 줄이고, 불필요한 반복 설명은 생략한다.
- 신선도 체크 실패로 브리핑을 중단한 경우에도, 중단 안내 메시지를 동일하게 슬랙에 발송한다.
- thread_ts 없이 단일 최상위 메시지로 발송한다. 분할 발송하지 않는다.
