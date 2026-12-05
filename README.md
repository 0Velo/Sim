# BITBACK SIM · Futures

OKX 공개 API의 실시간 시세로 돌아가는 **모의 선물 거래소**입니다. 바이낸스 선물 화면을 기준으로 만들었고, 실제 주문·자금은 오가지 않습니다.

- 라이브: https://0velo.github.io/Sim/
- 스택: Vite + React + TypeScript + lightweight-charts (정적 빌드, 서버 없음)

## 기능

- OKX USDT 무기한 선물 **전체 종목**(500+) 자동 로드, 검색·거래대금/변동률 정렬·즐겨찾기
- OKX Public WebSocket: 티커 / 호가(400단계) / 캔들(1m·5m·15m·1H·4H·1D) 실시간 + 자동 재연결
- 200봉 히스토리 + TradingView 경량 차트, 진입가·청산가·TP/SL 가격선
- 격리/교차, 1x~125x 레버리지 시트, 시장가/지정가, 호가 클릭 가격 입력, 25/50/75/100% 수량, TP/SL
- 종목·방향별 다중 포지션, 실시간 미실현 손익·ROI·마진 비율·강제청산
- 부분/전량 시장가 종료, 스위칭, TP/SL 수정, 지정가 미체결 주문 자동 체결
- 자산/내 정보: 총 평가 자산, 승률·거래 횟수·누적 실현 손익·최대 수익/손실, 일별 손익, 시드 리셋, 전체 거래 로그
- 모든 상태 localStorage 자동 저장, 모바일 하단 내비게이션(거래/시장/자산)
- 수익률 인증 카드(이미지 저장)

## 개발

```bash
npm install
npm run dev      # 개발 서버
npm run build    # dist/ 정적 빌드 (base: './')
npm run preview  # 빌드 미리보기
```

## 배포

- GitHub Pages: `main` 브랜치 `/docs` 폴더 (정적 빌드 결과물 커밋)
- `.github/workflows/deploy.yml`: GitHub Actions 배포용 워크플로우 (저장소 Pages 소스를 "GitHub Actions"로 바꿀 때 사용)

## 시세

- REST: `https://www.okx.com/api/v5/...`
- WS: `wss://ws.okx.com/ws/v5/public`
- 수수료: Maker 0.02% / Taker 0.05%, 유지증거금률 0.4% (모의 설정)

시세 데이터는 OKX 공개 API에서 브라우저가 직접 수신합니다. 투자 조언이 아니며, 모의 거래 결과는 실제 수익과 무관합니다.

차트 라이브러리: [lightweight-charts](https://github.com/tradingview/lightweight-charts) (Apache-2.0, TradingView).
