import { useEffect, useState } from 'react'
import { market } from '../lib/market'
import { sim } from '../lib/sim'
import { ui } from '../lib/ui'
import { useMarketTick, useSimTick } from '../hooks'
import { Modal } from './Modal'
import type { MarginMode } from '../lib/types'

export function LeverageSheet() {
  useMarketTick()
  useSimTick()
  const inst = market.inst
  const maxLev = 125
  const cur = inst ? sim.pref(inst.instId, maxLev) : null
  const [lev, setLev] = useState(cur?.leverage ?? 20)
  const [mode, setMode] = useState<MarginMode>(cur?.mode ?? 'isolated')

  useEffect(() => {
    if (cur) {
      setLev(Math.min(cur.leverage, maxLev))
      setMode(cur.mode)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inst?.instId])

  if (!inst) return null
  const presets = [1, 5, 10, 20, 50, 75, 100, 125].filter((p) => p <= maxLev)

  const close = () => ui.patch({ levOpen: false })
  const apply = () => {
    const ok = sim.setLeverage(inst.instId, lev)
    sim.setPref(inst.instId, { mode })
    if (ok || sim.pref(inst.instId).mode !== mode) close()
  }

  return (
    <Modal
      title={`${inst.symbol} 레버리지`}
      onClose={close}
      footer={
        <>
          <button className="btn ghost" onClick={close}>
            취소
          </button>
          <button className="btn primary" onClick={apply}>
            적용
          </button>
        </>
      }
    >
      <div className="modal-body" style={{ paddingTop: 4 }}>
        <div className="seg" style={{ alignSelf: 'center' }}>
          <button className={mode === 'cross' ? 'active' : ''} onClick={() => setMode('cross')}>
            교차
          </button>
          <button className={mode === 'isolated' ? 'active' : ''} onClick={() => setMode('isolated')}>
            격리
          </button>
        </div>
        <div className="lev-value num">
          {lev}
          <small>x</small>
        </div>
        <div className="slider" style={{ marginTop: 6 }}>
          <input
            type="range"
            min={1}
            max={maxLev}
            step={1}
            value={lev}
            onChange={(e) => setLev(Number(e.target.value))}
          />
        </div>
        <div className="lev-marks">
          <span>1x</span>
          <span>{Math.round(maxLev / 2)}x</span>
          <span>{maxLev}x</span>
        </div>
        <div className="lev-presets">
          {presets.map((p) => (
            <button key={p} className={lev === p ? 'active' : ''} onClick={() => setLev(p)}>
              {p}x
            </button>
          ))}
        </div>
        <div className="sheet-note">
          레버리지가 높을수록 <b>청산 위험</b>이 커집니다. {lev}x에서 가격이 약{' '}
          <b className="num">{(100 / lev).toFixed(2)}%</b>만 반대로 움직여도 포지션이 청산됩니다.
          <br />
          OKX 실제 최대 {inst.maxLever}x · 모의 최대 {maxLev}x · {mode === 'isolated' ? '격리' : '교차'} 모드
        </div>
      </div>
    </Modal>
  )
}
