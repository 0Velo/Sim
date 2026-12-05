import { useEffect, useRef, useState } from 'react'
import {
  ColorType,
  CrosshairMode,
  LineStyle,
  createChart,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type UTCTimestamp,
} from 'lightweight-charts'
import { market } from '../lib/market'
import { sim } from '../lib/sim'
import { useMarketTick, useSimTick } from '../hooks'
import { fmtPct, fmtPrice, fmtQty } from '../lib/format'
import type { Bar, Candle } from '../lib/types'

const BARS: Bar[] = ['1m', '5m', '15m', '1H', '4H', '1D']

export function ChartPanel() {
  const tick = useMarketTick()
  useSimTick()
  const hostRef = useRef<HTMLDivElement | null>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const candleSeries = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const volSeries = useRef<ISeriesApi<'Histogram'> | null>(null)
  const linesRef = useRef<IPriceLine[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [last, setLast] = useState<Candle | null>(null)
  const [hover, setHover] = useState<Candle | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  const inst = market.inst
  const instId = market.selected
  const bar = market.bar

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const chart = createChart(host, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: '#181a20' },
        textColor: '#848e9c',
        fontSize: 10,
        attributionLogo: false,
        fontFamily:
          "'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      },
      grid: {
        vertLines: { color: '#1d2127' },
        horzLines: { color: '#1d2127' },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: '#474d57', width: 1, style: LineStyle.Dashed, labelBackgroundColor: '#2b3139' },
        horzLine: { color: '#474d57', width: 1, style: LineStyle.Dashed, labelBackgroundColor: '#2b3139' },
      },
      rightPriceScale: {
        borderColor: '#2b3139',
        scaleMargins: { top: 0.08, bottom: 0.24 },
        entireTextOnly: true,
      },
      timeScale: {
        borderColor: '#2b3139',
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 4,
        barSpacing: 6,
        minBarSpacing: 1.4,
      },
      localization: { locale: 'ko-KR' },
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
    })
    chartRef.current = chart

    const cs = chart.addCandlestickSeries({
      upColor: '#0ecb81',
      downColor: '#f6465d',
      borderVisible: false,
      wickUpColor: '#0ecb81',
      wickDownColor: '#f6465d',
      priceLineVisible: true,
      priceLineColor: '#848e9c',
      priceLineStyle: LineStyle.Dotted,
      priceLineWidth: 1,
      lastValueVisible: true,
    })
    candleSeries.current = cs
    const vs = chart.addHistogramSeries({
      priceFormat: { type: 'volume' },
      priceScaleId: '',
      lastValueVisible: false,
      priceLineVisible: false,
    })
    vs.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } })
    volSeries.current = vs

    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        setHover(null)
        return
      }
      const d = param.seriesData.get(cs) as any
      if (d && d.open !== undefined) {
        const vd = param.seriesData.get(vs) as any
        setHover({
          time: Number(param.time),
          open: d.open,
          high: d.high,
          low: d.low,
          close: d.close,
          volume: vd?.value ?? 0,
        })
      }
    })

    return () => {
      chart.remove()
      chartRef.current = null
      candleSeries.current = null
      volSeries.current = null
      linesRef.current = []
    }
  }, [])

  useEffect(() => {
    const cs = candleSeries.current
    const vs = volSeries.current
    if (!cs || !vs) return
    let cancelled = false
    setLoading(true)
    setError('')
    setLast(null)
    setHover(null)
    market
      .loadCandles(instId, bar)
      .then((list) => {
        if (cancelled) return
        const cdata = list.map((c) => ({
          time: c.time as UTCTimestamp,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        }))
        const vdata = list.map((c) => ({
          time: c.time as UTCTimestamp,
          value: c.volume,
          color: c.close >= c.open ? 'rgba(14,203,129,0.35)' : 'rgba(246,70,93,0.35)',
        }))
        cs.setData(cdata)
        vs.setData(vdata)
        const n = list.length
        if (n) {
          chartRef.current?.timeScale().setVisibleLogicalRange({ from: n - 110, to: n + 4 })
          setLast(list[n - 1])
        }
        setLoading(false)
      })
      .catch((e) => {
        if (cancelled) return
        setError(e?.message || '차트를 불러오지 못했습니다')
        setLoading(false)
      })

    const off = market.onCandle((id, b, candle) => {
      if (id !== instId || b !== bar) return
      cs.update({
        time: candle.time as UTCTimestamp,
        open: candle.open,
        high: candle.high,
        low: candle.low,
        close: candle.close,
      })
      vs.update({
        time: candle.time as UTCTimestamp,
        value: candle.volume,
        color: candle.close >= candle.open ? 'rgba(14,203,129,0.35)' : 'rgba(246,70,93,0.35)',
      })
      setLast(candle)
    })
    return () => {
      cancelled = true
      off()
    }
  }, [instId, bar, reloadKey])

  // entry / liquidation / TP / SL price lines for positions on the current symbol
  const positions = sim.state.positions.filter((p) => p.instId === instId)
  const lineSig = positions
    .map((p) => `${p.id}:${p.entry}:${p.tp ?? ''}:${p.sl ?? ''}:${Math.round(sim.liqPrice(p) * 100)}`)
    .join('|')

  useEffect(() => {
    const cs = candleSeries.current
    if (!cs) return
    for (const l of linesRef.current) {
      try {
        cs.removePriceLine(l)
      } catch {
        /* noop */
      }
    }
    linesRef.current = []
    const tickSz = inst?.tickSz ?? 0.01
    for (const p of sim.state.positions.filter((x) => x.instId === instId)) {
      linesRef.current.push(
        cs.createPriceLine({
          price: p.entry,
          color: '#fcd535',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          title: '진입',
        }),
      )
      const liq = sim.liqPrice(p)
      if (isFinite(liq) && liq > 0) {
        linesRef.current.push(
          cs.createPriceLine({
            price: liq,
            color: '#f6465d',
            lineWidth: 1,
            lineStyle: LineStyle.Solid,
            axisLabelVisible: true,
            title: '청산',
          }),
        )
      }
      if (p.tp) {
        linesRef.current.push(
          cs.createPriceLine({
            price: p.tp,
            color: '#0ecb81',
            lineWidth: 1,
            lineStyle: LineStyle.Dotted,
            axisLabelVisible: true,
            title: 'TP',
          }),
        )
      }
      if (p.sl) {
        linesRef.current.push(
          cs.createPriceLine({
            price: p.sl,
            color: '#f6465d',
            lineWidth: 1,
            lineStyle: LineStyle.Dotted,
            axisLabelVisible: true,
            title: 'SL',
          }),
        )
      }
    }
    void tickSz
  }, [lineSig, instId, tickSzRef(inst?.tickSz)])

  const shown = hover || last
  const chg = shown ? ((shown.close - shown.open) / shown.open) * 100 : 0

  return (
    <div className="chart-panel">
      <div className="chart-toolbar">
        {BARS.map((b) => (
          <button key={b} className={'tf' + (bar === b ? ' active' : '')} onClick={() => market.setBar(b)}>
            {b}
          </button>
        ))}
        <div className="toolbar-sep" />
        <span className="tf" style={{ color: '#5e6673', cursor: 'default' }}>
          캔들
        </span>
        <div className="toolbar-spacer" />
        <div className="chart-meta">
          <span className="chart-tip">OKX 실시간</span>
        </div>
      </div>
      <div className="chart-host" ref={hostRef}>
        {inst && (
          <div className="chart-legend">
            <b style={{ color: '#eaecef' }}>{inst.symbol}</b>
            <span>{bar}</span>
            {shown && (
              <>
                <span className="opt">시 {fmtPrice(shown.open, inst.tickSz)}</span>
                <span className="opt">고 {fmtPrice(shown.high, inst.tickSz)}</span>
                <span className="opt">저 {fmtPrice(shown.low, inst.tickSz)}</span>
                <span className={chg >= 0 ? 'up' : 'down'}>
                  종 {fmtPrice(shown.close, inst.tickSz)} {fmtPct(chg)}
                </span>
                <span className="opt dim">거래량 {fmtQty(shown.volume, 0.001)}</span>
              </>
            )}
          </div>
        )}
        {loading && (
          <div className="chart-overlay">
            <div className="spinner" />
          </div>
        )}
        {!loading && error && (
          <div className="chart-overlay" style={{ pointerEvents: 'auto', flexDirection: 'column' }}>
            <div>{error}</div>
            <button className="ghost-btn" onClick={() => setReloadKey((k) => k + 1)}>
              다시 시도
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

// keep the price-line effect keyed on tick size without re-running every render
function tickSzRef(v?: number): number {
  return v ?? 0
}
