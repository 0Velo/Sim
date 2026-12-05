import { useMarketTick, useNow } from '../hooks'
import { market } from '../lib/market'
import { ui } from '../lib/ui'
import { countdown, fmtCompact, fmtPct, fmtPrice, fmtSigned } from '../lib/format'
import { ChevronDown, Star } from './icons'
import { sim } from '../lib/sim'
import { useSimTick } from '../hooks'

export function SymbolBar() {
  useMarketTick()
  useSimTick()
  const inst = market.inst
  const t = market.ticker
  const funding = market.funding
  useNow(1000)

  if (!inst || !t) {
    return (
      <div className="symbar">
        <div className="symbar-top">
          <button className="sym-btn" onClick={() => ui.patch({ symbolOpen: true })}>
            종목 선택 <ChevronDown size={15} />
          </button>
        </div>
      </div>
    )
  }

  const up = t.changePct >= 0
  const fav = sim.state.favorites.includes(inst.instId)

  return (
    <div className="symbar">
      <div className="symbar-top">
        <button className="sym-btn" onClick={() => ui.patch({ symbolOpen: true })}>
          {inst.symbol}
          <ChevronDown size={16} />
        </button>
        <span className="perp">무기한</span>
        <div className={'sym-price num ' + (up ? 'up' : 'down')}>{fmtPrice(t.last, inst.tickSz)}</div>
        <div className={'sym-change num ' + (up ? 'up' : 'down')}>
          {fmtPct(t.changePct)}
        </div>
        <div className="quick-actions">
          <button className="ghost-btn" onClick={() => sim.toggleFavorite(inst.instId)}>
            <Star size={12} filled={fav} /> 즐겨찾기
          </button>
          <button className="ghost-btn" onClick={() => ui.patch({ levOpen: true })}>
            {sim.pref(inst.instId, inst.maxLever).leverage}x
          </button>
        </div>
      </div>
      <div className="stats-row">
        <div className="stat">
          24h 고가 <b className="num">{fmtPrice(t.high24h, inst.tickSz)}</b>
        </div>
        <div className="stat">
          24h 저가 <b className="num">{fmtPrice(t.low24h, inst.tickSz)}</b>
        </div>
        <div className="stat">
          24h 거래대금 <b className="num">{fmtCompact(t.vol24hQuote)} USDT</b>
        </div>
        <div className="stat funding">
          펀딩비 / 남은 시간{' '}
          <b className={'num ' + (funding ? (funding.rate >= 0 ? 'up' : 'down') : '')}>
            {funding ? fmtSigned(funding.rate * 100, 4) + '%' : '--'}
            {funding && <span className="cd num">{countdown(funding.nextTime)}</span>}
          </b>
        </div>
        <div className="stat">
          최대 레버리지 <b className="num">{inst.maxLever}x</b>
        </div>
      </div>
    </div>
  )
}
