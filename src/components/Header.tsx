import { useMarketTick, useSimTick, useUiTick } from '../hooks'
import { market } from '../lib/market'
import { sim } from '../lib/sim'
import { ui, type Tab } from '../lib/ui'
import { fmtUsdt, fmtSigned } from '../lib/format'
import { User } from './icons'

const TABS: { id: Tab; label: string }[] = [
  { id: 'trade', label: '거래' },
  { id: 'market', label: '시장' },
  { id: 'assets', label: '자산' },
]

export function Header() {
  useMarketTick()
  useSimTick()
  useUiTick()
  const eq = sim.equity()
  const pnl = sim.unrealized()
  const status = market.wsStatus
  const statusText = status === 'open' ? '실시간' : status === 'connecting' ? '연결 중' : '재연결 중'

  return (
    <header className="header">
      <div className="brand">
        <span className="brand-mark">B</span>
        BITBACK <span className="sim">SIM</span>
      </div>
      <nav className="nav">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={'nav-btn' + (ui.tab === t.id ? ' active' : '')}
            onClick={() => ui.patch({ tab: t.id })}
          >
            {t.label}
          </button>
        ))}
      </nav>
      <div className="header-right">
        <div className={'ws ' + status} title="OKX 시세 연결 상태">
          <i />
          {statusText}
        </div>
        <div className="equity-mini">
          <b className="num">{fmtUsdt(eq)} USDT</b>
          <span className={'num ' + (pnl >= 0 ? 'up' : 'down')}>{fmtSigned(pnl)}</span>
        </div>
        <button className="avatar" onClick={() => ui.patch({ tab: 'assets' })} aria-label="내 정보">
          <User size={14} />
        </button>
      </div>
    </header>
  )
}
