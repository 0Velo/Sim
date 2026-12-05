import { useEffect, useMemo, useState } from 'react'
import { market } from '../lib/market'
import { sim, MMR, TAKER_FEE, MAKER_FEE } from '../lib/sim'
import { ui } from '../lib/ui'
import { useMarketTick, useSimTick, useUiTick } from '../hooks'
import { fmtPrice, fmtQty, fmtUsdt } from '../lib/format'
import { Minus, Plus, Sliders } from './icons'
import type { MarginMode, OrderType, Side } from '../lib/types'

function floorTo(v: number, step: number): number {
  if (!isFinite(v) || step <= 0) return 0
  return Math.floor(v / step + 1e-9) * step
}

export function OrderPanel() {
  useMarketTick()
  useSimTick()
  useUiTick()
  const inst = market.inst
  const t = market.ticker
  useUiTick()
  const prefs = inst ? sim.pref(inst.instId, inst.maxLever) : null

  const [type, setType] = useState<OrderType>('market')
  const [mode, setMode] = useState<MarginMode>('isolated')
  const [leverage, setLeverage] = useState(20)
  const [price, setPrice] = useState('')
  const [qty, setQty] = useState('')
  const [pct, setPct] = useState(0)
  const [tpOn, setTpOn] = useState(false)
  const [slOn, setSlOn] = useState(false)
  const [tp, setTp] = useState('')
  const [sl, setSl] = useState('')

  const instId = inst?.instId ?? ''
  const tickSz = inst?.tickSz ?? 0.01
  const step = inst ? inst.ctVal * inst.lotSz : 0.001
  const minQty = inst ? inst.ctVal * inst.minSz : 0.001

  // sync prefs on symbol change
  useEffect(() => {
    if (!prefs || !inst) return
    setType(prefs.type)
    setMode(prefs.mode)
    setLeverage(prefs.leverage)
    setPrice('')
    setQty('')
    setPct(0)
    setTpOn(false)
    setSlOn(false)
    setTp('')
    setSl('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instId])

  // reflect leverage/mode changes made in the sheet
  useEffect(() => {
    if (!prefs) return
    setLeverage(prefs.leverage)
    setMode(prefs.mode)
  }, [prefs?.leverage, prefs?.mode])

  // order-book click -> limit price
  useEffect(() => {
    if (ui.fillPrice == null) return
    setPrice(String(Number(ui.fillPrice.toFixed(Math.min(8, decimals(tickSz))))))
    setType('limit')
    sim.setPref(instId, { type: 'limit' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui.fillSeq])

  const last = t?.last ?? 0
  const priceNum = type === 'market' ? last : Number(price) || 0
  const qtyNum = Number(qty) || 0
  const notional = qtyNum * priceNum
  const margin = leverage > 0 ? notional / leverage : 0
  const feeRate = type === 'market' ? TAKER_FEE : MAKER_FEE
  const fee = notional * feeRate
  const available = sim.available
  const maxQty = priceNum > 0 ? floorTo((available * leverage) / priceNum, step) : 0

  const liqLong = priceNum * (1 - 1 / leverage + MMR)
  const liqShort = priceNum * (1 + 1 / leverage - MMR)

  const setPctAndQty = (p: number) => {
    setPct(p)
    if (!priceNum) return
    const v = floorTo((available * (p / 100) * leverage) / priceNum, step)
    setQty(v > 0 ? String(Number(v.toFixed(Math.min(10, decimals(step) + 2)))) : '')
  }

  const onChangeQty = (v: string) => {
    setQty(v.replace(/[^0-9.]/g, ''))
    const n = Number(v)
    if (!priceNum || !available || !isFinite(n)) {
      setPct(0)
      return
    }
    const m = (n * priceNum) / leverage
    setPct(Math.max(0, Math.min(100, Math.round((m / available) * 100))))
  }

  const stepPrice = (dir: 1 | -1) => {
    const cur = Number(price) || last
    const next = Math.max(tickSz, cur + dir * tickSz)
    setPrice(String(Number(next.toFixed(Math.min(8, decimals(tickSz))))))
  }

  const submit = (side: Side) => {
    if (!inst || !priceNum) {
      sim.toast('시세를 불러오는 중입니다', 'warn')
      return
    }
    let q = floorTo(Number(qty), step)
    if (!q || q < minQty - 1e-12) {
      sim.toast('수량을 입력해 주세요', 'warn')
      return
    }
    const tpNum = tpOn ? Number(tp) : undefined
    const slNum = slOn ? Number(sl) : undefined
    if (tpOn && (!tpNum || (side === 'long' ? tpNum <= priceNum : tpNum >= priceNum))) {
      sim.toast('익절가는 현재가 ' + (side === 'long' ? '위' : '아래') + '로 지정해 주세요', 'warn')
      return
    }
    if (slOn && (!slNum || (side === 'long' ? slNum >= priceNum : slNum <= priceNum))) {
      sim.toast('손절가는 현재가 ' + (side === 'long' ? '아래' : '위') + '로 지정해 주세요', 'warn')
      return
    }

    if (type === 'market') {
      const p = sim.open({ instId: inst.instId, side, qty: q, price: priceNum, leverage, mode, tp: tpNum, sl: slNum })
      if (p) {
        sim.toast(`${inst.symbol} ${side === 'long' ? '롱' : '숏'} ${leverage}x 진입 · ${fmtPrice(priceNum, tickSz)}`)
        setQty('')
        setPct(0)
      }
    } else {
      const ok = sim.placeLimit({
        instId: inst.instId,
        side,
        price: priceNum,
        qty: q,
        leverage,
        mode,
        tp: tpNum,
        sl: slNum,
      })
      if (ok) {
        setQty('')
        setPct(0)
      }
    }
  }

  const leverageColor = leverage >= 50 ? 'down' : leverage >= 20 ? 'yellow' : 'sub'
  const modeLabel = mode === 'isolated' ? '격리' : '교차'

  return (
    <div className="order-panel">
      <div className="order-top">
        <div className="seg">
          <button
            className={mode === 'cross' ? 'active' : ''}
            onClick={() => {
              setMode('cross')
              sim.setPref(instId, { mode: 'cross' })
            }}
          >
            교차
          </button>
          <button
            className={mode === 'isolated' ? 'active' : ''}
            onClick={() => {
              setMode('isolated')
              sim.setPref(instId, { mode: 'isolated' })
            }}
          >
            격리
          </button>
        </div>
        <button className="lev-chip" onClick={() => ui.patch({ levOpen: true })}>
          <Sliders size={11} /> {leverage}x
        </button>
        <span className="dim" style={{ marginLeft: 'auto', fontSize: 10 }}>
          {inst?.symbol ?? '--'} · {modeLabel}
        </span>
      </div>

      <div className="order-body">
        <div className="seg" style={{ alignSelf: 'flex-start' }}>
          <button
            className={type === 'limit' ? 'active' : ''}
            onClick={() => {
              setType('limit')
              sim.setPref(instId, { type: 'limit' })
              if (!price && last) setPrice(String(Number(last.toFixed(Math.min(8, decimals(tickSz))))))
            }}
          >
            지정가
          </button>
          <button
            className={type === 'market' ? 'active' : ''}
            onClick={() => {
              setType('market')
              sim.setPref(instId, { type: 'market' })
            }}
          >
            시장가
          </button>
        </div>

        <div className="field">
          <span className="lbl">가격</span>
          <input
            className="num"
            inputMode="decimal"
            placeholder={type === 'market' ? '시장가' : '가격'}
            value={type === 'market' ? '' : price}
            disabled={type === 'market'}
            onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ''))}
          />
          <span className="unit">USDT</span>
          {type === 'limit' && (
            <>
              <button className="step" onClick={() => stepPrice(-1)} aria-label="가격 내리기">
                <Minus size={11} />
              </button>
              <button className="step" onClick={() => stepPrice(1)} aria-label="가격 올리기">
                <Plus size={11} />
              </button>
            </>
          )}
        </div>

        <label className="tpsl-toggle">
          <input type="checkbox" checked={tpOn || slOn} onChange={(e) => {
            setTpOn(e.target.checked)
            setSlOn(e.target.checked)
          }} />
          TP/SL 지정 <span className="dim">(익절 / 손절)</span>
        </label>
        {(tpOn || slOn) && (
          <div className="order-row">
            <div className="field">
              <span className="lbl">익절</span>
              <input className="num" inputMode="decimal" placeholder="TP" value={tp} onChange={(e) => setTp(e.target.value.replace(/[^0-9.]/g, ''))} />
            </div>
            <div className="field">
              <span className="lbl">손절</span>
              <input className="num" inputMode="decimal" placeholder="SL" value={sl} onChange={(e) => setSl(e.target.value.replace(/[^0-9.]/g, ''))} />
            </div>
          </div>
        )}

        <div className="field">
          <span className="lbl">수량</span>
          <input className="num" inputMode="decimal" placeholder="0" value={qty} onChange={(e) => onChangeQty(e.target.value)} />
          <span className="unit">{inst?.base ?? ''}</span>
        </div>

        <div className="slider">
          <input type="range" min={0} max={100} value={pct} onChange={(e) => setPctAndQty(Number(e.target.value))} />
        </div>
        <div className="pct-row">
          {[25, 50, 75, 100].map((p) => (
            <button key={p} onClick={() => setPctAndQty(p)}>
              {p}%
            </button>
          ))}
        </div>

        <div className="info-rows">
          <div className="info-row">
            <span>주문 가능</span>
            <b className="num">{fmtUsdt(available)} USDT</b>
          </div>
          <div className="info-row">
            <span>최대 주문</span>
            <b className="num">
              {fmtQty(maxQty, step)} {inst?.base}
            </b>
          </div>
          <div className="info-row">
            <span>필요 증거금</span>
            <b className="num">{fmtUsdt(margin)} USDT</b>
          </div>
          <div className="info-row">
            <span>주문 비용 ({type === 'market' ? '0.05' : '0.02'}%)</span>
            <b className="num">{fmtUsdt(fee, 4)} USDT</b>
          </div>
          <div className="info-row">
            <span>예상 청산가</span>
            <b className="num">
              <span className="down">{fmtPrice(liqLong, tickSz)}</span>
              <span className="dim"> / </span>
              <span className="down">{fmtPrice(liqShort, tickSz)}</span>
            </b>
          </div>
          <div className="info-row">
            <span>레버리지 위험도</span>
            <b className={leverageColor}>{leverage}x</b>
          </div>
        </div>

        <div className="side-btns">
          <button className="side-btn" onClick={() => submit('long')} disabled={!inst}>
            매수 / 롱
            <small className="num">{fmtPrice(last, tickSz)}</small>
          </button>
          <button className="side-btn short" onClick={() => submit('short')} disabled={!inst}>
            매도 / 숏
            <small className="num">{fmtPrice(last, tickSz)}</small>
          </button>
        </div>
      </div>
      <div className="order-note">모의 주문입니다 · 실제 자금이 오가지 않습니다</div>
    </div>
  )
}

function decimals(step: number): number {
  const s = String(step)
  if (s.includes('e-')) return Number(s.split('e-')[1])
  const i = s.indexOf('.')
  return i < 0 ? 0 : s.length - i - 1
}
