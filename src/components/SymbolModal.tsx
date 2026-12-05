import { useEffect, useMemo, useState } from 'react'
import { market } from '../lib/market'
import { sim } from '../lib/sim'
import { ui } from '../lib/ui'
import { useSimTick } from '../hooks'
import { Modal } from './Modal'
import { fmtCompact, fmtPct, fmtPrice } from '../lib/format'
import { Search, Star } from './icons'

type Sort = 'vol' | 'chg' | 'name'

export function SymbolModal() {
  useSimTick()
  const [query, setQuery] = useState('')
  const [favOnly, setFavOnly] = useState(false)
  const [sort, setSort] = useState<Sort>('vol')
  const [snap, setSnap] = useState(0)

  useEffect(() => {
    const t = window.setInterval(() => setSnap((s) => s + 1), 5000)
    return () => window.clearInterval(t)
  }, [])

  const rows = useMemo(() => {
    const list = market.instruments.filter((i) => {
      if (favOnly && !sim.state.favorites.includes(i.instId)) return false
      if (!query) return true
      const q = query.toUpperCase().replace(/[^A-Z0-9]/g, '')
      return i.symbol.includes(q) || i.base.includes(q)
    })
    const withT = list.map((i) => ({ inst: i, t: market.tickers[i.instId] }))
    withT.sort((a, b) => {
      if (sort === 'name') return a.inst.symbol.localeCompare(b.inst.symbol)
      if (sort === 'chg') return (b.t?.changePct ?? -999) - (a.t?.changePct ?? -999)
      return (b.t?.vol24hQuote ?? 0) - (a.t?.vol24hQuote ?? 0)
    })
    return withT
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, favOnly, sort, snap, sim.state.favorites])

  const close = () => ui.patch({ symbolOpen: false })

  return (
    <Modal title="종목 선택" onClose={close} className="sym-modal">
      <div className="sym-search">
        <Search size={14} />
        <input
          autoFocus
          placeholder="코인 이름 검색 (예: BTC, SOL)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button className="dim" onClick={() => setQuery('')} style={{ fontSize: 11 }}>
            지우기
          </button>
        )}
      </div>
      <div className="sym-tabs">
        <button className={'tab' + (!favOnly ? ' active' : '')} onClick={() => setFavOnly(false)}>
          USDT 무기한 <span className="dim num" style={{ marginLeft: 4 }}>{market.instruments.length}</span>
        </button>
        <button className={'tab' + (favOnly ? ' active' : '')} onClick={() => setFavOnly(true)}>
          즐겨찾기 <span className="dim num" style={{ marginLeft: 4 }}>{sim.state.favorites.length}</span>
        </button>
        <div className="sort-chips">
          <button className={sort === 'vol' ? 'active' : ''} onClick={() => setSort('vol')}>
            거래대금
          </button>
          <button className={sort === 'chg' ? 'active' : ''} onClick={() => setSort('chg')}>
            변동률
          </button>
          <button className={sort === 'name' ? 'active' : ''} onClick={() => setSort('name')}>
            이름
          </button>
        </div>
      </div>
      <div className="sym-cols">
        <span />
        <span>종목</span>
        <span>현재가</span>
        <span>24h 변동</span>
        <span>거래대금</span>
      </div>
      <div className="sym-list">
        {rows.map(({ inst, t }) => {
          const fav = sim.state.favorites.includes(inst.instId)
          return (
            <div
              key={inst.instId}
              className={'sym-row' + (inst.instId === market.selected ? ' active' : '')}
              onClick={() => {
                market.select(inst.instId)
                close()
              }}
            >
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
              <div className="sym-name">
                {inst.symbol}
                <span>{inst.base} 무기한 · 최대 {inst.maxLever}x</span>
              </div>
              <span className="last num">{fmtPrice(t?.last, inst.tickSz)}</span>
              <span className={'chg num ' + ((t?.changePct ?? 0) >= 0 ? 'up' : 'down')}>
                {t ? fmtPct(t.changePct) : '--'}
              </span>
              <span className="vol num">{t ? fmtCompact(t.vol24hQuote) : '--'}</span>
            </div>
          )
        })}
        {rows.length === 0 && <div className="empty">검색 결과가 없습니다</div>}
      </div>
    </Modal>
  )
}
