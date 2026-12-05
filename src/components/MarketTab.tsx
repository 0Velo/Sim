import { useEffect, useMemo, useState } from 'react'
import { market } from '../lib/market'
import { sim } from '../lib/sim'
import { ui } from '../lib/ui'
import { useSimTick } from '../hooks'
import { fmtCompact, fmtPct, fmtPrice, timeStr } from '../lib/format'
import { Search, Star } from './icons'

type Filter = 'all' | 'fav' | 'up' | 'down'

export function MarketTab() {
  useSimTick()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [snap, setSnap] = useState(0)

  useEffect(() => {
    const t = window.setInterval(() => {
      setSnap((s) => s + 1)
      void market.refreshTickers()
    }, 15000)
    return () => window.clearInterval(t)
  }, [])

  const rows = useMemo(() => {
    const list = market.instruments.filter((i) => {
      if (filter === 'fav' && !sim.state.favorites.includes(i.instId)) return false
      const chg = market.tickers[i.instId]?.changePct ?? 0
      if (filter === 'up' && chg <= 0) return false
      if (filter === 'down' && chg >= 0) return false
      if (!query) return true
      const q = query.toUpperCase().replace(/[^A-Z0-9]/g, '')
      return i.symbol.includes(q) || i.base.includes(q)
    })
    return list
      .map((i) => ({ inst: i, t: market.tickers[i.instId] }))
      .sort((a, b) => (b.t?.vol24hQuote ?? 0) - (a.t?.vol24hQuote ?? 0))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, filter, snap, sim.state.favorites])

  return (
    <div className="page">
      <div className="page-head">
        <h1>시장</h1>
        <span className="sub" style={{ fontSize: 11 }}>
          USDT 무기한 선물 · OKX 실시간
        </span>
        <span className="dim" style={{ marginLeft: 'auto', fontSize: 10.5 }}>
          {timeStr(Date.now())} 갱신
        </span>
      </div>

      <div className="market-search">
        <Search size={15} />
        <input placeholder="종목 검색" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      <div className="tabs" style={{ height: 34, marginBottom: 8 }}>
        {(
          [
            ['all', '전체'],
            ['fav', '즐겨찾기'],
            ['up', '상승'],
            ['down', '하락'],
          ] as [Filter, string][]
        ).map(([id, label]) => (
          <button key={id} className={'tab' + (filter === id ? ' active' : '')} onClick={() => setFilter(id)}>
            {label}
          </button>
        ))}
        <span className="right-align dim" style={{ fontSize: 10.5, alignSelf: 'center' }}>
          거래대금순 · {rows.length}개
        </span>
      </div>

      <div className="market-list">
        {rows.map(({ inst, t }) => {
          const chg = t?.changePct ?? 0
          const fav = sim.state.favorites.includes(inst.instId)
          return (
            <div
              key={inst.instId}
              className="market-row"
              onClick={() => {
                market.select(inst.instId)
                ui.patch({ tab: 'trade' })
              }}
            >
              <div className="name">
                <button
                  className={'star-btn' + (fav ? ' on' : '')}
                  onClick={(e) => {
                    e.stopPropagation()
                    sim.toggleFavorite(inst.instId)
                  }}
                  aria-label="즐겨찾기"
                >
                  <Star size={13} filled={fav} />
                </button>
                {inst.symbol}
                <span>{inst.maxLever}x</span>
              </div>
              <div className="last num">{fmtPrice(t?.last, inst.tickSz)}</div>
              <div className={'chg num ' + (chg >= 0 ? 'up' : 'down')}>{fmtPct(chg)}</div>
              <div className="vol num">
                {t ? fmtCompact(t.vol24hQuote) : '--'}
                <small>24h 거래대금</small>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
