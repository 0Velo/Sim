import { useMarketTick } from '../hooks'
import { market } from '../lib/market'
import { ui } from '../lib/ui'
import { fmtCompact, fmtPrice, fmtQty } from '../lib/format'
import type { BookLevel } from '../lib/types'

const DEPTH_ROWS = 11

export function OrderBook() {
  useMarketTick()
  const inst = market.inst
  const t = market.ticker
  const book = market.book
  const tick = inst?.tickSz ?? 0.01

  const asks = (book?.asks ?? []).slice(0, DEPTH_ROWS)
  const bids = (book?.bids ?? []).slice(0, DEPTH_ROWS)
  const asksDesc = [...asks].reverse()

  const totalOf = (levels: BookLevel[]) => levels.reduce((s, l) => s + l.size, 0)
  const maxTotal = Math.max(totalOf(asks), totalOf(bids), 1)

  const cum = (levels: BookLevel[]) => {
    let acc = 0
    return levels.map((l) => {
      acc += l.size
      return { ...l, total: acc }
    })
  }
  const askRows = cum(asks).reverse()
  const bidRows = cum(bids)
  const spread = asks[0] && bids[0] ? asks[0].price - bids[0].price : 0

  const row = (l: BookLevel & { total: number }, kind: 'ask' | 'bid') => (
    <div
      key={kind + l.price}
      className={'book-row ' + kind}
      onClick={() => ui.usePrice(l.price)}
      title="클릭하면 지정가로 입력됩니다"
    >
      <span className="depth" style={{ width: `${Math.min(100, (l.total / maxTotal) * 100)}%` }} />
      <span className="px num">{fmtPrice(l.price, tick)}</span>
      <span className="sz num">{fmtQty(l.size, 0.001)}</span>
      <span className="tot num">{fmtQty(l.total, 0.001)}</span>
    </div>
  )

  return (
    <div className="book">
      <div className="book-head">
        <span>호가</span>
        <span className="dim" style={{ fontSize: 10.5 }}>
          {inst ? '최소 ' + fmtQty(inst.minSz * inst.ctVal, inst.lotSz) + ' ' + inst.base : ''}
        </span>
      </div>
      <div className="book-cols">
        <span>가격(USDT)</span>
        <span>수량({inst?.base ?? ''})</span>
        <span>누적</span>
      </div>
      <div className="book-body">
        {askRows.length === 0 && <BookSkeleton kind="ask" />}
        {askRows.map((l) => row(l, 'ask'))}
        <div className="book-mid">
          <span className={'price num ' + ((t?.changePct ?? 0) >= 0 ? 'up' : 'down')}>
            {fmtPrice(t?.last, tick)}
          </span>
          <span className="mark num">현재가 · 스프레드 {fmtPrice(spread, tick)}</span>
        </div>
        {bidRows.length === 0 && <BookSkeleton kind="bid" />}
        {bidRows.map((l) => row(l, 'bid'))}
      </div>
      <div className="book-foot">
        <span>
          24h 거래대금 <span className="num">{t ? fmtCompact(t.vol24hQuote) : '--'}</span>
        </span>
        <span>호가 단위 {fmtPrice(tick, tick)}</span>
      </div>
    </div>
  )
}

function BookSkeleton({ kind }: { kind: 'ask' | 'bid' }) {
  return (
    <>
      {Array.from({ length: DEPTH_ROWS }).map((_, i) => (
        <div key={kind + i} className={'book-row ' + kind} style={{ opacity: 0.35 }}>
          <span className="depth" style={{ width: `${20 + ((i * 7) % 55)}%` }} />
          <span className="px num">--</span>
          <span className="sz num">--</span>
          <span className="tot num">--</span>
        </div>
      ))}
    </>
  )
}
