import type { Bar, Book, BookLevel, Candle, FundingInfo, Instrument, Ticker } from './types'
import { fetchCandles, fetchFunding, fetchInstruments, fetchTickers, mapTicker, type RawTicker } from './okx'
import { OkxWS, type WsStatus } from './ws'

const LS_KEY = 'bitback-sim-ui-v1'

export type LoadState = 'idle' | 'loading' | 'ready' | 'error'

export class Market {
  instruments: Instrument[] = []
  instMap = new Map<string, Instrument>()
  tickers: Record<string, Ticker> = {}
  book: Book | null = null
  funding: FundingInfo | null = null
  state: LoadState = 'idle'
  error = ''
  wsStatus: WsStatus = 'offline'
  selected = 'BTC-USDT-SWAP'
  bar: Bar = '15m'
  version = 0

  private ws = new OkxWS()
  private listeners = new Set<() => void>()
  private notifyTimer: number | null = null
  private lastNotify = 0
  private candles = new Map<string, Candle[]>()
  private candleListeners = new Set<(instId: string, bar: string, c: Candle, confirmed: boolean) => void>()
  private started = false

  constructor() {
    try {
      const raw = localStorage.getItem(LS_KEY)
      if (raw) {
        const ui = JSON.parse(raw)
        if (typeof ui.selected === 'string') this.selected = ui.selected
        if (['1m', '5m', '15m', '1H', '4H', '1D'].includes(ui.bar)) this.bar = ui.bar
      }
    } catch {
      /* ignore */
    }
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  getVersion = (): number => this.version

  private notify(force = false) {
    const fire = () => {
      this.lastNotify = Date.now()
      this.notifyTimer = null
      this.version++
      this.listeners.forEach((l) => l())
    }
    if (force) {
      if (this.notifyTimer) {
        window.clearTimeout(this.notifyTimer)
        this.notifyTimer = null
      }
      fire()
      return
    }
    const elapsed = Date.now() - this.lastNotify
    if (elapsed > 90) fire()
    else if (!this.notifyTimer) this.notifyTimer = window.setTimeout(fire, 90 - elapsed)
  }

  get inst(): Instrument | undefined {
    return this.instMap.get(this.selected)
  }

  get ticker(): Ticker | undefined {
    return this.tickers[this.selected]
  }

  price(instId: string): number | undefined {
    return this.tickers[instId]?.last
  }

  priceMap(): Record<string, number> {
    const out: Record<string, number> = {}
    for (const k in this.tickers) out[k] = this.tickers[k].last
    return out
  }

  async start() {
    if (this.started) return
    this.started = true
    this.state = 'loading'
    this.notify(true)
    let lastErr = ''
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const [instruments, tickers] = await Promise.all([fetchInstruments(), fetchTickers()])
        if (!instruments.length) throw new Error('종목을 불러오지 못했습니다')
        this.instruments = instruments
        this.instMap = new Map(instruments.map((i) => [i.instId, i]))
        if (!this.instMap.has(this.selected)) this.selected = instruments[0].instId
        for (const t of tickers) this.tickers[t.instId] = t
        this.state = 'ready'
        this.notify(true)
        this.startWs()
        this.subscribeSelection()
        void this.refreshFunding()
        return
      } catch (e: any) {
        lastErr = e?.message || String(e)
        await new Promise((r) => setTimeout(r, 900 * (attempt + 1)))
      }
    }
    this.state = 'error'
    this.error = lastErr
    this.notify(true)
  }

  retry() {
    this.started = false
    void this.start()
  }

  private startWs() {
    this.ws.onStatus = (s) => {
      this.wsStatus = s
      this.notify(true)
    }
    this.ws.onTicker = (instId, raw: RawTicker) => {
      const t = mapTicker({ ...raw, instId })
      this.tickers[instId] = t
      this.notify()
    }
    this.ws.onBook = (instId, bids, asks, ts, action) => {
      if (instId !== this.selected) return
      const sortB = (l: BookLevel[]) => [...l].sort((a, b) => b.price - a.price).slice(0, 30)
      const sortA = (l: BookLevel[]) => [...l].sort((a, b) => a.price - b.price).slice(0, 30)
      if (action === 'snapshot' || !this.book) {
        this.book = { instId, bids: sortB(bids), asks: sortA(asks), ts }
      } else {
        this.book = {
          instId,
          bids: sortB(mergeLevels(this.book.bids, bids)),
          asks: sortA(mergeLevels(this.book.asks, asks)),
          ts,
        }
      }
      this.notify()
    }
    this.ws.onCandle = (instId, bar, candle, confirmed) => {
      const key = instId + ':' + bar
      const list = this.candles.get(key)
      if (list) {
        const last = list[list.length - 1]
        if (last && last.time === candle.time) list[list.length - 1] = candle
        else if (!last || candle.time > last.time) {
          list.push(candle)
          if (list.length > 600) list.shift()
        }
      } else {
        this.candles.set(key, [candle])
      }
      this.candleListeners.forEach((l) => l(instId, bar, candle, confirmed))
      if (instId === this.selected && bar === this.bar) this.notify()
    }
    this.ws.start()
  }

  // tickers for the whole market would be heavy; the selected symbol gets realtime,
  // and the market list is refreshed by REST polling.
  private subscribedTicker = ''
  private subscribedBook = ''
  private subscribedCandle: { channel: string; instId: string } | null = null

  private subscribeSelection() {
    const inst = this.selected
    const candleChannel = 'candle' + this.bar
    if (this.subscribedTicker && this.subscribedTicker !== inst) {
      this.ws.unsubscribe('tickers', this.subscribedTicker)
    }
    if (this.subscribedBook && this.subscribedBook !== inst) {
      this.ws.unsubscribe('books', this.subscribedBook)
    }
    if (this.subscribedCandle && (this.subscribedCandle.instId !== inst || this.subscribedCandle.channel !== candleChannel)) {
      this.ws.unsubscribe(this.subscribedCandle.channel, this.subscribedCandle.instId)
    }
    this.ws.subscribe('tickers', inst)
    this.ws.subscribe('books', inst)
    this.ws.subscribe(candleChannel, inst)
    this.subscribedTicker = inst
    this.subscribedBook = inst
    this.subscribedCandle = { channel: candleChannel, instId: inst }
  }

  select(instId: string) {
    if (this.selected === instId) return
    this.selected = instId
    this.book = null
    this.funding = null
    this.candles.delete(instId + ':' + this.bar)
    this.subscribeSelection()
    this.persistUi()
    this.notify(true)
    void this.refreshFunding()
  }

  setBar(bar: Bar) {
    if (this.bar === bar) return
    this.bar = bar
    this.candles.delete(this.selected + ':' + bar)
    this.subscribeSelection()
    this.persistUi()
    this.notify(true)
  }

  private persistUi() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({ selected: this.selected, bar: this.bar }))
    } catch {
      /* noop */
    }
  }

  async refreshFunding() {
    const id = this.selected
    try {
      const f = await fetchFunding(id)
      if (this.selected === id) {
        this.funding = f
        this.notify(true)
      }
    } catch {
      /* keep previous */
    }
  }

  async refreshTickers() {
    try {
      const list = await fetchTickers()
      for (const t of list) this.tickers[t.instId] = t
      this.notify(true)
    } catch {
      /* ignore polling errors */
    }
  }

  async loadCandles(instId = this.selected, bar = this.bar): Promise<Candle[]> {
    const key = instId + ':' + bar
    const cached = this.candles.get(key)
    if (cached && cached.length > 50) return cached
    const list = await fetchCandles(instId, bar, 200)
    this.candles.set(key, list)
    return list
  }

  onCandle(fn: (instId: string, bar: string, c: Candle, confirmed: boolean) => void): () => void {
    this.candleListeners.add(fn)
    return () => this.candleListeners.delete(fn)
  }
}

function mergeLevels(prev: BookLevel[], changes: BookLevel[]): BookLevel[] {
  if (!prev.length) return changes
  const map = new Map<number, number>()
  for (const l of prev) map.set(l.price, l.size)
  for (const l of changes) {
    if (l.size <= 0) map.delete(l.price)
    else map.set(l.price, l.size)
  }
  const out: BookLevel[] = []
  map.forEach((size, price) => {
    if (size > 0) out.push({ price, size })
  })
  return out
}

export const market = new Market()
