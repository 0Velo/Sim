import { useEffect } from 'react'
import { market } from './lib/market'
import { sim } from './lib/sim'
import { ui } from './lib/ui'
import { useMarketTick, useSimTick, useUiTick } from './hooks'
import { Header } from './components/Header'
import { SymbolBar } from './components/SymbolBar'
import { ChartPanel } from './components/ChartPanel'
import { OrderPanel } from './components/OrderPanel'
import { OrderBook } from './components/OrderBook'
import { PositionsPanel } from './components/PositionsPanel'
import { MarketTab } from './components/MarketTab'
import { AssetsTab } from './components/AssetsTab'
import { BottomNav } from './components/BottomNav'
import { SymbolModal } from './components/SymbolModal'
import { LeverageSheet } from './components/LeverageSheet'
import { EditTpSlModal } from './components/EditTpSlModal'
import { PartialCloseModal } from './components/PartialCloseModal'
import { PnlCardModal } from './components/PnlCardModal'
import { ConfirmModal } from './components/ConfirmModal'
import { Toasts } from './components/Toasts'

export default function App() {
  useMarketTick()
  useSimTick()
  useUiTick()

  useEffect(() => {
    void market.start()
    // one-time seed of the engine marks
    sim.tick(market.priceMap())
  }, [])

  // simulation engine loop
  useEffect(() => {
    const t = window.setInterval(() => sim.tick(market.priceMap()), 160)
    return () => window.clearInterval(t)
  }, [])

  // market list polling + funding refresh
  useEffect(() => {
    const a = window.setInterval(() => void market.refreshTickers(), 20000)
    const b = window.setInterval(() => void market.refreshFunding(), 60000)
    return () => {
      window.clearInterval(a)
      window.clearInterval(b)
    }
  }, [])

  // funding schedule -> simulation
  useEffect(() => {
    sim.setFunding(
      market.funding
        ? { instId: market.funding.instId, rate: market.funding.rate, nextTime: market.funding.nextTime }
        : null,
    )
  }, [market.funding])

  // scroll the page back to the top when the tab changes
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [ui.tab])

  if (market.state === 'idle' || market.state === 'loading') {
    return (
      <div className="boot">
        <div className="boot-inner">
          <div className="mark">
            BITBACK <span>SIM</span>
          </div>
          <div className="spinner" />
          <div>OKX 실시간 시장 데이터를 불러오는 중…</div>
          <div style={{ fontSize: 10.5, color: '#5e6673' }}>USDT 무기한 선물 전체 종목</div>
        </div>
      </div>
    )
  }

  if (market.state === 'error') {
    return (
      <div className="boot">
        <div className="boot-inner">
          <div className="mark">
            BITBACK <span>SIM</span>
          </div>
          <div style={{ color: '#f6465d' }}>시세를 불러오지 못했습니다</div>
          <div style={{ fontSize: 11, color: '#848e9c', maxWidth: 320, textAlign: 'center' }}>{market.error}</div>
          <button className="btn primary" style={{ width: 160 }} onClick={() => market.retry()}>
            다시 시도
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <Header />
      {ui.tab === 'trade' && (
        <>
          <SymbolBar />
          <div className="trade-layout">
            <div className="chart-col">
              <ChartPanel />
              <PositionsPanel />
            </div>
            <aside className="side-col">
              <OrderPanel />
              <OrderBook />
            </aside>
          </div>
        </>
      )}
      {ui.tab === 'market' && <MarketTab />}
      {ui.tab === 'assets' && <AssetsTab />}
      <BottomNav />
      {ui.symbolOpen && <SymbolModal />}
      {ui.levOpen && <LeverageSheet />}
      {ui.editPos && <EditTpSlModal />}
      {ui.partialPos && <PartialCloseModal />}
      {ui.card && <PnlCardModal />}
      <ConfirmModal />
      <Toasts />
    </div>
  )
}
