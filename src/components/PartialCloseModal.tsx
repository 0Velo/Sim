import { useEffect, useState } from 'react'
import { sim } from '../lib/sim'
import { ui } from '../lib/ui'
import { market } from '../lib/market'
import { useMarketTick } from '../hooks'
import { Modal } from './Modal'
import { fmtPrice, fmtQty, fmtSigned, fmtUsdt } from '../lib/format'

export function PartialCloseModal() {
  useMarketTick()
  const pos = sim.state.positions.find((p) => p.id === ui.partialPos)
  const inst = pos ? market.instMap.get(pos.instId) : undefined
  const px = pos ? market.tickers[pos.instId]?.last ?? 0 : 0
  const [qty, setQty] = useState('')

  useEffect(() => {
    setQty('')
  }, [pos?.id])

  if (!pos) return null
  const close = () => ui.patch({ partialPos: null })
  const q = Math.min(pos.qty, Number(qty) || 0)
  const pnl = (px - pos.entry) * q * (pos.side === 'long' ? 1 : -1)
  const marginPart = pos.qty > 0 ? (pos.margin * q) / pos.qty : 0

  const submit = () => {
    if (!q || q <= 0) {
      sim.toast('수량을 입력해 주세요', 'warn')
      return
    }
    sim.close(pos.id, px, q, 'manual')
    sim.toast(`${inst?.symbol ?? pos.instId} ${fmtQty(q, inst?.lotSz ?? 0.001)} ${inst?.base ?? ''} 부분 종료`)
    close()
  }

  return (
    <Modal
      title="부분 종료"
      onClose={close}
      footer={
        <>
          <button className="btn ghost" onClick={close}>
            취소
          </button>
          <button className="btn red" onClick={submit}>
            시장가 종료
          </button>
        </>
      }
    >
      <div className="modal-body">
        <div className="info-row" style={{ fontSize: 11.5 }}>
          <span className="sub">
            {inst?.symbol} · {pos.side === 'long' ? '롱' : '숏'} {pos.leverage}x
          </span>
          <b className="num">보유 {fmtQty(pos.qty, inst?.lotSz ?? 0.001)} {inst?.base}</b>
        </div>
        <div className="field">
          <span className="lbl">수량</span>
          <input
            className="num"
            inputMode="decimal"
            placeholder="0"
            value={qty}
            onChange={(e) => setQty(e.target.value.replace(/[^0-9.]/g, ''))}
          />
          <span className="unit">{inst?.base}</span>
        </div>
        <div className="pct-row">
          {[25, 50, 75, 100].map((p) => (
            <button
              key={p}
              onClick={() =>
                setQty(String(Number((pos.qty * (p / 100)).toFixed(Math.min(8, decimals(inst?.lotSz ?? 0.001) + 2)))))
              }
            >
              {p}%
            </button>
          ))}
        </div>
        <div className="info-rows">
          <div className="info-row">
            <span>현재가</span>
            <b className="num">{fmtPrice(px, inst?.tickSz ?? 0.01)} USDT</b>
          </div>
          <div className="info-row">
            <span>해제 증거금</span>
            <b className="num">{fmtUsdt(marginPart)} USDT</b>
          </div>
          <div className="info-row">
            <span>예상 실현 손익</span>
            <b className={'num ' + (pnl >= 0 ? 'up' : 'down')}>{fmtSigned(pnl)} USDT</b>
          </div>
        </div>
      </div>
    </Modal>
  )
}

function decimals(v: number): number {
  const s = String(v)
  const i = s.indexOf('.')
  return i < 0 ? 0 : s.length - i - 1
}
