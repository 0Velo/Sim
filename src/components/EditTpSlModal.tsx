import { useEffect, useState } from 'react'
import { sim } from '../lib/sim'
import { ui } from '../lib/ui'
import { market } from '../lib/market'
import { useMarketTick } from '../hooks'
import { Modal } from './Modal'
import { fmtPrice } from '../lib/format'

export function EditTpSlModal() {
  useMarketTick()
  const pos = sim.state.positions.find((p) => p.id === ui.editPos)
  const inst = pos ? market.instMap.get(pos.instId) : undefined
  const px = pos ? market.tickers[pos.instId]?.last ?? 0 : 0
  const [tp, setTp] = useState('')
  const [sl, setSl] = useState('')

  useEffect(() => {
    setTp(pos?.tp ? String(pos.tp) : '')
    setSl(pos?.sl ? String(pos.sl) : '')
  }, [pos?.id, pos?.tp, pos?.sl])

  if (!pos) return null
  const close = () => ui.patch({ editPos: null })

  const save = () => {
    const tpNum = tp ? Number(tp) : undefined
    const slNum = sl ? Number(sl) : undefined
    if (tpNum && (pos.side === 'long' ? tpNum <= px : tpNum >= px)) {
      sim.toast('익절가는 현재가 ' + (pos.side === 'long' ? '위' : '아래') + '여야 합니다', 'warn')
      return
    }
    if (slNum && (pos.side === 'long' ? slNum >= px : slNum <= px)) {
      sim.toast('손절가는 현재가 ' + (pos.side === 'long' ? '아래' : '위') + '여야 합니다', 'warn')
      return
    }
    sim.updateTpSl(pos.id, tpNum, slNum)
    close()
  }

  return (
    <Modal
      title="TP/SL 수정"
      onClose={close}
      footer={
        <>
          <button
            className="btn ghost"
            onClick={() => {
              sim.updateTpSl(pos.id, undefined, undefined)
              close()
            }}
          >
            삭제
          </button>
          <button className="btn primary" onClick={save}>
            저장
          </button>
        </>
      }
    >
      <div className="modal-body">
        <div className="info-row" style={{ fontSize: 11.5 }}>
          <span className="sub">
            {inst?.symbol} · {pos.side === 'long' ? '롱' : '숏'} {pos.leverage}x
          </span>
          <b className="num">
            현재가 {fmtPrice(px, inst?.tickSz ?? 0.01)} USDT
          </b>
        </div>
        <div className="field">
          <span className="lbl">익절가 (TP)</span>
          <input
            className="num"
            inputMode="decimal"
            placeholder="미설정"
            value={tp}
            onChange={(e) => setTp(e.target.value.replace(/[^0-9.]/g, ''))}
          />
          <span className="unit">USDT</span>
        </div>
        <div className="field">
          <span className="lbl">손절가 (SL)</span>
          <input
            className="num"
            inputMode="decimal"
            placeholder="미설정"
            value={sl}
            onChange={(e) => setSl(e.target.value.replace(/[^0-9.]/g, ''))}
          />
          <span className="unit">USDT</span>
        </div>
        <div className="sheet-note">
          지정한 가격에 도달하면 시장가로 자동 청산됩니다. 진입가 기준 예상 수익률은{' '}
          <b>
            {tp
              ? (((Number(tp) - pos.entry) / pos.entry) * 100 * pos.leverage * (pos.side === 'long' ? 1 : -1)).toFixed(1) +
                '%'
              : '--'}
          </b>
          입니다.
        </div>
      </div>
    </Modal>
  )
}
