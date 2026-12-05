import { useState } from 'react'
import { market } from '../lib/market'
import { sim } from '../lib/sim'
import { ui } from '../lib/ui'
import { useMarketTick, useSimTick } from '../hooks'
import { fmtPrice, fmtQty, fmtSigned, fmtUsdt, timeStr } from '../lib/format'
import { ChevronRight, Swap } from './icons'

type Tab = 'pos' | 'orders' | 'history'

const REASON: Record<string, string> = {
  manual: '수동 종료',
  tp: '익절',
  sl: '손절',
  liquidation: '강제청산',
  switch: '스위칭',
}

export function PositionsPanel() {
  useMarketTick()
  useSimTick()
  const [tab, setTab] = useState<Tab>('pos')
  const positions = sim.state.positions
  const orders = sim.state.orders
  const history = sim.state.history
  const unreal = sim.unrealized()

  const priceOf = (instId: string) => market.tickers[instId]?.last ?? 0
  const tickOf = (instId: string) => market.instMap.get(instId)?.tickSz ?? 0.01
  const baseOf = (instId: string) => market.instMap.get(instId)?.base ?? ''

  return (
    <div className="panel position-area">
      <div className="panel-head">
        <div className="tabs">
          <button className={'tab' + (tab === 'pos' ? ' active' : '')} onClick={() => setTab('pos')}>
            포지션 <span className="count num">{positions.length}</span>
          </button>
          <button className={'tab' + (tab === 'orders' ? ' active' : '')} onClick={() => setTab('orders')}>
            미체결 주문 <span className="count num">{orders.length}</span>
          </button>
          <button className={'tab' + (tab === 'history' ? ' active' : '')} onClick={() => setTab('history')}>
            거래 내역
          </button>
        </div>
        {tab === 'pos' && positions.length > 0 && (
          <span className="right-align" style={{ fontSize: 11 }}>
            <span className={'num ' + (unreal >= 0 ? 'up' : 'down')}>{fmtSigned(unreal)} USDT</span>
            <button
              className="link-btn"
              style={{ marginLeft: 10 }}
              onClick={() =>
                ui.patch({
                  confirm: {
                    title: '전체 포지션 종료',
                    body: '모든 포지션을 시장가로 종료합니다. 계속할까요?',
                    confirmText: '전체 종료',
                    danger: true,
                    action: () => sim.closeAll(),
                  },
                })
              }
            >
              전체 종료
            </button>
          </span>
        )}
        {tab === 'orders' && orders.length > 0 && (
          <button className="right-align link-btn" onClick={() => sim.cancelAll()}>
            전체 취소
          </button>
        )}
      </div>

      <div className="table-wrap">
        {tab === 'pos' && (
          <table className="dt">
            <thead>
              <tr>
                <th>종목 / 방향</th>
                <th>수량</th>
                <th>진입가</th>
                <th>현재가</th>
                <th>청산가</th>
                <th>증거금</th>
                <th>미실현 손익</th>
                <th>TP / SL</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              {positions.length === 0 && (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: 0 }}>
                    <div className="empty">
                      보유 중인 포지션이 없습니다
                      <span className="dim">주문 패널에서 롱 / 숏으로 진입해 보세요</span>
                    </div>
                  </td>
                </tr>
              )}
              {positions.map((p) => {
                const px = priceOf(p.instId)
                const pnl = sim.pnl(p, px)
                const roi = p.margin > 0 ? (pnl / p.margin) * 100 : 0
                const inst = market.instMap.get(p.instId)
                return (
                  <tr key={p.id}>
                    <td>
                      {inst?.symbol ?? p.instId}
                      <span className={'pos-side ' + p.side}>{p.side === 'long' ? '롱' : '숏'}</span>
                      <span className="cell-sub">{p.leverage}x · {p.mode === 'isolated' ? '격리' : '교차'}</span>
                    </td>
                    <td>
                      {fmtQty(p.qty, inst?.lotSz ?? 0.001)}
                      <span className="cell-sub">{baseOf(p.instId)}</span>
                    </td>
                    <td className="num">{fmtPrice(p.entry, tickOf(p.instId))}</td>
                    <td className="num">{fmtPrice(px, tickOf(p.instId))}</td>
                    <td className="num down">{fmtPrice(sim.liqPrice(p), tickOf(p.instId))}</td>
                    <td className="num">
                      {fmtUsdt(p.margin)}
                      <span className="cell-sub">비율 {sim.marginRatio(p).toFixed(1)}%</span>
                    </td>
                    <td className={'num ' + (pnl >= 0 ? 'up' : 'down')}>
                      {fmtSigned(pnl)}
                      <span className="cell-sub">{roi >= 0 ? '+' : ''}{roi.toFixed(2)}%</span>
                    </td>
                    <td className="num">
                      <span className="up">{p.tp ? fmtPrice(p.tp, tickOf(p.instId)) : '-'}</span>
                      <span className="cell-sub down">{p.sl ? fmtPrice(p.sl, tickOf(p.instId)) : '-'}</span>
                    </td>
                    <td>
                      <div className="act-row">
                        <button className="mini-btn danger" onClick={() => sim.close(p.id, px, undefined, 'manual')}>
                          종료
                        </button>
                        <button className="mini-btn" onClick={() => ui.patch({ partialPos: p.id })}>
                          부분
                        </button>
                        <button className="mini-btn" onClick={() => ui.patch({ editPos: p.id })}>
                          TP/SL
                        </button>
                        <button
                          className="mini-btn"
                          title="반대 방향으로 전환"
                          onClick={() =>
                            ui.patch({
                              confirm: {
                                title: '포지션 스위칭',
                                body: `${inst?.symbol ?? p.instId} ${p.side === 'long' ? '롱' : '숏'} 포지션을 종료하고 같은 증거금으로 ${
                                  p.side === 'long' ? '숏' : '롱'
                                } 포지션을 시장가로 엽니다.`,
                                confirmText: '스위칭',
                                action: () => sim.switchPosition(p.id),
                              },
                            })
                          }
                        >
                          <Swap size={10} />
                        </button>
                        <button
                          className="mini-btn yellow"
                          onClick={() =>
                            ui.patch({
                              card: {
                                instId: p.instId,
                                side: p.side,
                                leverage: p.leverage,
                                pnl,
                                roi,
                                entry: p.entry,
                                exit: px,
                                openedAt: p.openedAt,
                              },
                            })
                          }
                        >
                          카드
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}

        {tab === 'orders' && (
          <table className="dt">
            <thead>
              <tr>
                <th>종목 / 방향</th>
                <th>지정가</th>
                <th>수량</th>
                <th>레버리지</th>
                <th>TP / SL</th>
                <th>접수 시간</th>
                <th>관리</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 0 }}>
                    <div className="empty">미체결 주문이 없습니다</div>
                  </td>
                </tr>
              )}
              {orders.map((o) => {
                const inst = market.instMap.get(o.instId)
                return (
                  <tr key={o.id}>
                    <td>
                      {inst?.symbol ?? o.instId}
                      <span className={'pos-side ' + o.side}>{o.side === 'long' ? '롱' : '숏'}</span>
                      <span className="cell-sub">지정가</span>
                    </td>
                    <td className="num">{fmtPrice(o.price, tickOf(o.instId))}</td>
                    <td className="num">
                      {fmtQty(o.qty, inst?.lotSz ?? 0.001)} {inst?.base}
                    </td>
                    <td className="num">{o.leverage}x</td>
                    <td className="num">
                      <span className="up">{o.tp ? fmtPrice(o.tp, tickOf(o.instId)) : '-'}</span>
                      <span className="cell-sub down">{o.sl ? fmtPrice(o.sl, tickOf(o.instId)) : '-'}</span>
                    </td>
                    <td className="num">{timeStr(o.createdAt)}</td>
                    <td>
                      <div className="act-row">
                        <button className="mini-btn danger" onClick={() => sim.cancelOrder(o.id)}>
                          취소
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}

        {tab === 'history' && (
          <table className="dt">
            <thead>
              <tr>
                <th>종목 / 방향</th>
                <th>진입 → 청산</th>
                <th>수량</th>
                <th>레버리지</th>
                <th>실현 손익</th>
                <th>ROI</th>
                <th>구분</th>
                <th>청산 시간</th>
                <th>카드</th>
              </tr>
            </thead>
            <tbody>
              {history.length === 0 && (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', padding: 0 }}>
                    <div className="empty">아직 청산된 거래가 없습니다</div>
                  </td>
                </tr>
              )}
              {history.slice(0, 100).map((h) => {
                const inst = market.instMap.get(h.instId)
                return (
                  <tr key={h.id}>
                    <td>
                      {inst?.symbol ?? h.instId}
                      <span className={'pos-side ' + h.side}>{h.side === 'long' ? '롱' : '숏'}</span>
                    </td>
                    <td className="num">
                      {fmtPrice(h.entry, tickOf(h.instId))} → {fmtPrice(h.exit, tickOf(h.instId))}
                    </td>
                    <td className="num">{fmtQty(h.qty, inst?.lotSz ?? 0.001)}</td>
                    <td className="num">{h.leverage}x</td>
                    <td className={'num ' + (h.pnl >= 0 ? 'up' : 'down')}>{fmtSigned(h.pnl)}</td>
                    <td className={'num ' + (h.roi >= 0 ? 'up' : 'down')}>
                      {h.roi >= 0 ? '+' : ''}
                      {h.roi.toFixed(2)}%
                    </td>
                    <td>{REASON[h.reason] || h.reason}</td>
                    <td className="num">{timeStr(h.closedAt)}</td>
                    <td>
                      <button
                        className="mini-btn yellow"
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
                        인증 카드
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* mobile cards */}
      <div className="pos-cards">
        {tab === 'pos' &&
          (positions.length === 0 ? (
            <div className="pcards-empty">
              보유 중인 포지션이 없습니다
              <div className="dim" style={{ marginTop: 4, fontSize: 10.5 }}>
                아래 주문 패널에서 롱 / 숏으로 진입해 보세요
              </div>
            </div>
          ) : (
            positions.map((p) => {
              const px = priceOf(p.instId)
              const pnl = sim.pnl(p, px)
              const roi = p.margin > 0 ? (pnl / p.margin) * 100 : 0
              const inst = market.instMap.get(p.instId)
              return (
                <div className="pcard" key={p.id}>
                  <div className="pcard-top">
                    {inst?.symbol ?? p.instId}
                    <span className={'pos-side ' + p.side}>{p.side === 'long' ? '롱' : '숏'}</span>
                    <span className="lev">
                      {p.leverage}x · {p.mode === 'isolated' ? '격리' : '교차'}
                    </span>
                    <span className={'roi num ' + (pnl >= 0 ? 'up' : 'down')}>
                      {roi >= 0 ? '+' : ''}
                      {roi.toFixed(2)}%
                    </span>
                  </div>
                  <div className="pcard-grid">
                    <div>
                      수량 <b className="num">{fmtQty(p.qty, inst?.lotSz ?? 0.001)}</b>
                    </div>
                    <div>
                      진입가 <b className="num">{fmtPrice(p.entry, tickOf(p.instId))}</b>
                    </div>
                    <div>
                      청산가 <b className="num down">{fmtPrice(sim.liqPrice(p), tickOf(p.instId))}</b>
                    </div>
                    <div>
                      증거금 <b className="num">{fmtUsdt(p.margin)}</b>
                    </div>
                    <div>
                      TP <b className="num up">{p.tp ? fmtPrice(p.tp, tickOf(p.instId)) : '-'}</b>
                    </div>
                    <div>
                      SL <b className="num down">{p.sl ? fmtPrice(p.sl, tickOf(p.instId)) : '-'}</b>
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 7 }}>
                    <span className="dim" style={{ fontSize: 10 }}>
                      미실현 손익
                    </span>
                    <span className={'num ' + (pnl >= 0 ? 'up' : 'down')} style={{ fontWeight: 700 }}>
                      {fmtSigned(pnl)} USDT
                    </span>
                  </div>
                  <div className="pcard-actions">
                    <button className="mini-btn danger" onClick={() => sim.close(p.id, px, undefined, 'manual')}>
                      종료
                    </button>
                    <button className="mini-btn" onClick={() => ui.patch({ partialPos: p.id })}>
                      부분
                    </button>
                    <button className="mini-btn" onClick={() => ui.patch({ editPos: p.id })}>
                      TP/SL
                    </button>
                    <button
                      className="mini-btn"
                      onClick={() =>
                        ui.patch({
                          confirm: {
                            title: '포지션 스위칭',
                            body: '반대 방향으로 전환합니다.',
                            confirmText: '스위칭',
                            action: () => sim.switchPosition(p.id),
                          },
                        })
                      }
                    >
                      스위칭
                    </button>
                    <button
                      className="mini-btn yellow"
                      onClick={() =>
                        ui.patch({
                          card: {
                            instId: p.instId,
                            side: p.side,
                            leverage: p.leverage,
                            pnl,
                            roi,
                            entry: p.entry,
                            exit: px,
                            openedAt: p.openedAt,
                          },
                        })
                      }
                    >
                      카드
                    </button>
                  </div>
                </div>
              )
            })
          ))}

        {tab === 'orders' &&
          (orders.length === 0 ? (
            <div className="pcards-empty">미체결 주문이 없습니다</div>
          ) : (
            orders.map((o) => {
              const inst = market.instMap.get(o.instId)
              return (
                <div className="pcard" key={o.id}>
                  <div className="pcard-top">
                    {inst?.symbol ?? o.instId}
                    <span className={'pos-side ' + o.side}>{o.side === 'long' ? '롱' : '숏'}</span>
                    <span className="lev">지정가 · {o.leverage}x</span>
                    <button className="mini-btn danger" style={{ marginLeft: 'auto' }} onClick={() => sim.cancelOrder(o.id)}>
                      취소
                    </button>
                  </div>
                  <div className="pcard-grid">
                    <div>
                      가격 <b className="num">{fmtPrice(o.price, tickOf(o.instId))}</b>
                    </div>
                    <div>
                      수량 <b className="num">{fmtQty(o.qty, inst?.lotSz ?? 0.001)}</b>
                    </div>
                    <div>
                      TP/SL{' '}
                      <b className="num">
                        {o.tp ? fmtPrice(o.tp, tickOf(o.instId)) : '-'} / {o.sl ? fmtPrice(o.sl, tickOf(o.instId)) : '-'}
                      </b>
                    </div>
                  </div>
                </div>
              )
            })
          ))}

        {tab === 'history' &&
          (history.length === 0 ? (
            <div className="pcards-empty">거래 내역이 없습니다</div>
          ) : (
            history.slice(0, 40).map((h) => {
              const inst = market.instMap.get(h.instId)
              return (
                <div
                  className="pcard"
                  key={h.id}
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
                  <div className="pcard-top">
                    {inst?.symbol ?? h.instId}
                    <span className={'pos-side ' + h.side}>{h.side === 'long' ? '롱' : '숏'}</span>
                    <span className="lev">
                      {h.leverage}x · {REASON[h.reason] || h.reason}
                    </span>
                    <span className={'roi num ' + (h.pnl >= 0 ? 'up' : 'down')}>{fmtSigned(h.pnl)}</span>
                  </div>
                  <div className="pcard-grid">
                    <div>
                      진입 <b className="num">{fmtPrice(h.entry, tickOf(h.instId))}</b>
                    </div>
                    <div>
                      청산 <b className="num">{fmtPrice(h.exit, tickOf(h.instId))}</b>
                    </div>
                    <div>
                      ROI{' '}
                      <b className={'num ' + (h.roi >= 0 ? 'up' : 'down')}>
                        {h.roi >= 0 ? '+' : ''}
                        {h.roi.toFixed(2)}%
                      </b>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', marginTop: 6, fontSize: 10, color: '#5e6673' }}>
                    {timeStr(h.closedAt)}
                    <ChevronRight size={11} style={{ marginLeft: 'auto' }} />
                  </div>
                </div>
              )
            })
          ))}
      </div>
    </div>
  )
}
