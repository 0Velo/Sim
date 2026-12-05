import { useEffect, useState, useSyncExternalStore } from 'react'
import { market } from './lib/market'
import { sim } from './lib/sim'
import { ui } from './lib/ui'

export function useMarketTick(): number {
  return useSyncExternalStore(market.subscribe, market.getVersion, market.getVersion)
}

export function useSimTick(): number {
  return useSyncExternalStore(sim.subscribe, sim.getVersion, sim.getVersion)
}

export function useUiTick(): number {
  return useSyncExternalStore(ui.subscribe, ui.getVersion, ui.getVersion)
}

/** re-render every N ms (countdowns, funding timer) */
export function useNow(interval = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), interval)
    return () => window.clearInterval(t)
  }, [interval])
  return now
}
