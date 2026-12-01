<p align="center">
  <img src="docs/readme/poster.png" width="420" alt="SeatMe 포스터">
</p>

# SeatMe ✈️

내 취향에 맞는 비행기 좌석을 골라 주는 서비스 · 2026 멋쟁이사자처럼 제주대 14기 프로젝트

SeatMe는 내 취향을 반영해, 항공편마다 나에게 맞는 좌석 TOP 3를 이유와 함께 골라 줍니다.

<p align="center">
  <img src="docs/readme/recommend.png" width="240" alt="좌석 추천 화면">
  &nbsp;&nbsp;
  <img src="docs/readme/group.png" width="240" alt="함께 좌석 찾기 화면">
</p>

- 서비스: https://seatme.bus-relay.workers.dev
- 저장소: https://github.com/munho-kang/seatMe

## 주요 기능

| 기능 | 설명 |
|---|---|
| 💺 좌석 추천 | 내 취향(Seat Profile)에 맞는 좌석을 점수 순으로 추천, 잘 맞는 점 · 아쉬운 점 안내 |
| 👥 함께 좌석 찾기 | 초대 링크로 일행 참여, 붙어 앉을 수 있는 좌석 BEST 3를 실시간으로 계산 |
| 🧾 좌석 추가금 | 항공사 · 노선 · 출발일별 사전 좌석 지정 요금 표시 (추천 점수에는 미반영) |
| 🎫 왕복 · 예매 연결 | 가는 편 · 오는 편 좌석을 각각 선택, 항공사 예매 화면으로 연결 |

## 추천 기준

좌석마다 6개 항목을 0\~1점으로 매기고, 사용자가 고른 중요도(1\~5)로 가중 평균해 100점 만점으로 계산합니다.

| 항목 | 높은 점수 |
|---|---|
| 햇빛 | 해 위치와 비행 방향으로 볼 때 해가 들지 않는 쪽 |
| 창밖 풍경 | 날개에 가리지 않는 창가 |
| 조용함 | 앞쪽, 화장실 · 갤리에서 먼 좌석 |
| 흔들림 | 날개에 가까운 열 |
| 빨리 내리기 | 앞쪽 열 |
| 창가/통로 | 원하는 위치 |

- 항공사가 공개하지 않은 정보는 "나쁨"이 아닌 "모름"으로 표시
- 출발 · 도착 공항 날씨가 흐림 · 비 · 눈이면 햇빛 부담이 적다고 안내 (점수에는 미반영)

## 시스템 구성도

<p align="center">
  <img src="docs/readme/architecture.png" alt="SeatMe 시스템 구성도">
</p>

- **항공편 검색**: 시간표는 국토교통부, 기종은 한국공항공사에서 받아 편명으로 합친 뒤 좌석 배치도 연결
- **좌석 배치도 40개**: 9개 항공사 · 23가지 기종 조합을 공식 좌석 그림과 하나하나 비교해 직접 제작
- **배포**: Cloudflare 서울 리전에서 화면과 서버를 함께 실행, 저장은 D1

## 팀

| <img src="https://github.com/munho-kang.png" width="80"> | <img src="https://github.com/uis25.png" width="80"> | <img src="https://github.com/dadusdy14.png" width="80"> |
|:---:|:---:|:---:|
| [munho-kang](https://github.com/munho-kang) | [uis25](https://github.com/uis25) | [dadusdy14](https://github.com/dadusdy14) |
| 역할 | 역할 | 역할 |

## 개발 환경

화면(React + Vite, `src/`)과 서버(TypeScript, `server/`)가 한 저장소에 있고, Cloudflare Worker 하나로 같이 배포된다.

## 내 컴퓨터에서 켜기

터미널 두 개를 쓴다.

```sh
npm install
npm run dev          # 화면  http://localhost:5173
npm run server       # 서버  http://localhost:8787 — 화면의 /api/... 요청이 여기로 넘어온다
```

서버는 `.dev.vars` 파일에서 공공데이터 인증키 세 개를 읽는다. 파일을 만들고 아래 세 줄을 넣는다.

```
MOLIT_SERVICE_KEY=...
KAC_API_KEY=...
KMA_SERVICE_KEY=...
```

이메일 가입 · 비밀번호 찾기의 인증번호 메일은 [Brevo](https://www.brevo.com)로 보낸다. 쓰려면 두 줄을 더 넣는다 (없으면 인증번호 요청이 503).

```
BREVO_API_KEY=...    # Brevo > SMTP & API > API Keys
MAIL_FROM=...        # Brevo > Senders에서 확인을 마친 보내는 주소
```

키 값은 팀 메신저로 받는다. 이 파일은 저장소에 올라가지 않는다 (절대 커밋하지 않기).

## 확인

```sh
npm test             # 화면 검사 + 서버 테스트
npm run lint
npm run build        # 타입 검사 + 화면 빌드 (dist/)
```

## 배포 (Cloudflare)

```sh
npx wrangler login   # 처음 한 번
npm run deploy       # 화면을 빌드해서 서버와 함께 올린다
```

- 설정은 `wrangler.jsonc`. `placement` 줄(서울)은 지우면 안 된다 — 없으면 서버가 미국에서 돌아 공공데이터가 몇 초씩 걸린다.
- 인증키는 Cloudflare 비밀 보관함에 있다. 키를 바꿀 때: `npx wrangler secret bulk .dev.vars`
- 좌석 배치도 파일(`server/seatmaps/*.json`)을 더하면 `server/seatmaps/index.ts`에도 한 줄 적는다 (잊으면 테스트가 실패한다).
