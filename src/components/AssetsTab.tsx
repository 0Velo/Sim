import { market } from '../lib/market'
import { sim } from '../lib/sim'
import { ui } from '../lib/ui'
import { useSimTick } from '../hooks'
import { dateKey, fmtPct, fmtSigned, fmtUsdt, timeStr } from '../lib/format'
import { External, Plus, Trash, Wallet } from './icons'

const ALPHAX = 'https://www.alphax.com/partner/A97KvA'
const DISCORD = 'https://discord.gg/bitback'

export function AssetsTab() {
  useSimTick()
  const s = sim.state
  const st = sim.stats()
  const equity = sim.equity()
  const unreal = sim.unrealized()
  const seedPnl = equity - s.seed
  const seedPnlPct = s.seed > 0 ? (seedPnl / s.seed) * 100 : 0

  // last 7 days (oldest first)
  const days: { key: string; label: string; pnl: number; trades: number }[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const key = dateKey(d.getTime())
    const v = s.daily[key] || { pnl: 0, trades: 0 }
    days.push({ key, label: `${d.getMonth() + 1}/${d.getDate()}`, pnl: v.pnl, trades: v.trades })
  }
  const maxAbs = Math.max(1, ...days.map((d) => Math.abs(d.pnl)))
  const daySum = days.reduce((a, b) => a + b.pnl, 0)

  const reset = () =>
    ui.patch({
      confirm: {
        title: '모의 잔고 리셋',
        body: '모든 포지션·주문·거래 내역이 지워지고 10,000 USDT로 다시 시작합니다. 이 기기에 저장된 기록이 초기화됩니다.',
        confirmText: '리셋',
        danger: true,
        action: () => sim.reset(10000),
      },
    })

  return (
    <div className="page">
      <div className="page-head">
        <h1>자산 / 내 정보</h1>
        <span className="sub" style={{ fontSize: 11 }}>
          모의 선물 계좌
        </span>
      </div>

      <div className="assets-hero">
        <div className="label">총 평가 자산 (USDT)</div>
        <div className="total num">
          {fmtUsdt(equity)}
          <small>USDT</small>
        </div>
        <div className={'change num ' + (seedPnl >= 0 ? 'up' : 'down')}>
          {fmtSigned(seedPnl)} USDT ({fmtPct(seedPnlPct)}) · 시작 시드 대비
        </div>
        <div className="hero-grid">
          <div className="hero-cell">
            <div className="k">가용 잔고</div>
            <div className="v num">{fmtUsdt(sim.available)}</div>
          </div>
          <div className="hero-cell">
            <div className="k">포지션 증거금</div>
            <div className="v num">{fmtUsdt(sim.positionMargin())}</div>
          </div>
          <div className="hero-cell">
            <div className="k">미실현 손익</div>
            <div className={'v num ' + (unreal >= 0 ? 'up' : 'down')}>{fmtSigned(unreal)}</div>
          </div>
        </div>
      </div>

      <div className="asset-grid">
        <div className="card">
          <h3>
            <Wallet size={14} /> 성과 요약
            <span className="more">{st.trades}회 청산 기준</span>
          </h3>
          <div className="stat-grid">
            <div className="stat-cell">
              <div className="k">승률</div>
              <div className="v num">{st.trades ? st.winRate.toFixed(1) + '%' : '--'}</div>
              <div className="s">
                {st.wins}승 {st.losses}패
              </div>
            </div>
            <div className="stat-cell">
              <div className="k">총 거래 횟수</div>
              <div className="v num">{st.trades}</div>
              <div className="s">청산 완료 포지션</div>
            </div>
            <div className="stat-cell">
              <div className="k">누적 실현 손익</div>
              <div className={'v num ' + (st.realized >= 0 ? 'up' : 'down')}>{fmtSigned(st.realized)}</div>
              <div className="s">수수료 차감 후</div>
            </div>
            <div className="stat-cell">
              <div className="k">최대 수익</div>
              <div className="v num up">{st.wins ? fmtSigned(st.maxProfit) : '--'}</div>
              <div className="s">{st.wins ? fmtPct(st.bestRoi) : '수익 거래 없음'}</div>
            </div>
            <div className="stat-cell">
              <div className="k">최대 손실</div>
              <div className="v num down">{st.losses ? fmtSigned(st.maxLoss) : '--'}</div>
              <div className="s">{st.losses ? fmtPct(st.worstRoi) : '손실 거래 없음'}</div>
            </div>
            <div className="stat-cell">
              <div className="k">총 수수료</div>
              <div className="v num">{fmtUsdt(st.fees, 2)}</div>
              <div className="s">
                평균 수익 {st.avgProfit ? fmtUsdt(st.avgProfit) : '--'} / 평균 손실 {st.avgLoss ? fmtUsdt(st.avgLoss) : '--'}
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <h3>
            일별 손익
            <span className="more">최근 7일</span>
          </h3>
          <div className="daily">
            {days.map((d) => {
              const w = (Math.abs(d.pnl) / maxAbs) * 100
              return (
                <div className="daily-row" key={d.key}>
                  <span>{d.label}</span>
                  <div className="daily-bar">
                    <i
                      style={{
                        width: (d.pnl === 0 ? 0 : Math.max(2, w)) + '%',
                        background: d.pnl > 0 ? 'rgba(14,203,129,0.65)' : 'rgba(246,70,93,0.65)',
                        left: 0,
                      }}
                    />
                  </div>
                  <b className={'num ' + (d.pnl >= 0 ? 'up' : 'down')}>{d.pnl === 0 ? '0.00' : fmtSigned(d.pnl)}</b>
                </div>
              )
            })}
          </div>
          <div className="info-row" style={{ marginTop: 10, fontSize: 11 }}>
            <span className="sub">7일 합계</span>
            <b className={'num ' + (daySum >= 0 ? 'up' : 'down')}>{fmtSigned(daySum)} USDT</b>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 12 }}>
        <h3>
          시드 관리
          <span className="more">저장 시드 {fmtUsdt(s.seed, 0)} USDT</span>
        </h3>
        <div className="danger-zone">
          <button className="ghost-btn" onClick={reset}>
            <Trash size={12} /> 10,000 USDT로 리셋
          </button>
          <button className="ghost-btn" onClick={() => sim.addFunds(1000)}>
            <Plus size={12} /> 1,000 USDT 충전
          </button>
          <button
            className="ghost-btn"
            onClick={() =>
              ui.patch({
                confirm: {
                  title: '전체 포지션 종료',
                  body: '모든 포지션을 시장가로 종료합니다.',
                  confirmText: '전체 종료',
                  danger: true,
                  action: () => sim.closeAll(),
                },
              })
            }
          >
            포지션 전체 종료
          </button>
        </div>
        <div className="dim" style={{ fontSize: 10.5, marginTop: 8, lineHeight: 1.5 }}>
          모든 상태는 이 브라우저(localStorage)에 자동 저장됩니다. 잔고·포지션·기록은 실제 자금과 무관한 모의
          데이터입니다.
        </div>
      </div>

      <div className="card" style={{ marginBottom: 12 }}>
        <h3>
          거래 내역
          <span className="more">{s.history.length}건</span>
        </h3>
        <div className="trade-log">
          {s.history.length === 0 && <div className="empty">아직 체결된 거래가 없습니다</div>}
          {s.history.slice(0, 60).map((h) => {
            const inst = market.instMap.get(h.instId)
            return (
              <div
                key={h.id}
                className="log-row"
                onClick={() =>
                  ui.patch({
                    card: {
                      instId: h.instId,
                      side: h.side,
                      leverage: h.leverage,
                      pnl: h.pnl,
                      roi: h.roi,
                      entry: h.entry,
                      exit: h.exit,
                      openedAt: h.openedAt,
                      closedAt: h.closedAt,
                      reason: h.reason,
                    },
                  })
                }
              >
                <div className="meta">
                  <span>
                    {inst?.symbol ?? h.instId}
                    <span className={'pos-side ' + h.side} style={{ marginLeft: 6 }}>
                      {h.side === 'long' ? '롱' : '숏'}
                    </span>
                  </span>
                  <small>
                    {h.leverage}x · {timeStr(h.closedAt)} · {h.reason === 'liquidation' ? '강제청산' : h.reason === 'tp' ? '익절' : h.reason === 'sl' ? '손절' : h.reason === 'switch' ? '스위칭' : '수동'}
                  </small>
                </div>
                <div className="roi num">
                  {h.roi >= 0 ? '+' : ''}
                  {h.roi.toFixed(2)}%
                </div>
                <div className={'pnl num ' + (h.pnl >= 0 ? 'up' : 'down')}>{fmtSigned(h.pnl)}</div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 12 }}>
        <h3>내 정보</h3>
        <div className="profile-row">
          <span className="k">닉네임</span>
          <span className="v">Velo · BITBACK 운영진</span>
        </div>
        <div className="profile-row">
          <span className="k">계정 유형</span>
          <span className="v">모의 선물 계좌 (USDT-M 무기한)</span>
        </div>
        <div className="profile-row">
          <span className="k">거래 수수료</span>
          <span className="v num">Maker 0.02% / Taker 0.05%</span>
        </div>
        <div className="profile-row">
          <span className="k">시작일</span>
          <span className="v num">{timeStr(s.createdAt)}</span>
        </div>
        <div className="profile-row">
          <span className="k">데이터 보관</span>
          <span className="v">이 기기 · localStorage</span>
        </div>
      </div>

      <div className="promo">
        <a className="promo-card" href={ALPHAX} target="_blank" rel="noreferrer">
          <span className="promo-icon">A</span>
          <div>
            <div className="t">알파엑스 25% 페이백으로 실전 시작하기</div>
            <div className="d">현물·선물 수수료 25% 영구 페이백 · 추천인 코드 A97KvA</div>
          </div>
          <span className="go">
            <External size={15} />
          </span>
        </a>
        <a className="promo-card" href={DISCORD} target="_blank" rel="noreferrer">
          <span className="promo-icon">B</span>
          <div>
            <div className="t">BITBACK 디스코드 참여하기</div>
            <div className="d">실시간 타점 · 이벤트 · 수익 인증 커뮤니티</div>
          </div>
          <span className="go">
            <External size={15} />
          </span>
        </a>
      </div>

      <div className="dim" style={{ fontSize: 10, textAlign: 'center', marginTop: 18, lineHeight: 1.6 }}>
        BITBACK SIM은 실제 주문을 내지 않는 모의 거래 시뮬레이터입니다.
        <br />
        시세는 OKX 공개 API에서 실시간으로 수신합니다. 투자 손실에 대한 책임은 본인에게 있습니다.
      </div>
    </div>
  )
}
