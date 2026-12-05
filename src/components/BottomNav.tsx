import { useUiTick } from '../hooks'
import { ui, type Tab } from '../lib/ui'
import { Candles, Grid, Wallet } from './icons'

const ITEMS: { id: Tab; label: string; icon: (p: any) => JSX.Element }[] = [
  { id: 'trade', label: '거래', icon: Candles },
  { id: 'market', label: '시장', icon: Grid },
  { id: 'assets', label: '자산', icon: Wallet },
]

export function BottomNav() {
  useUiTick()
  return (
    <nav className="bottom-nav">
      {ITEMS.map((it) => {
        const Icon = it.icon
        return (
          <button
            key={it.id}
            className={ui.tab === it.id ? 'active' : ''}
            onClick={() => ui.patch({ tab: it.id })}
          >
            <Icon size={19} />
            {it.label}
          </button>
        )
      })}
    </nav>
  )
}
