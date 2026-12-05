import type { BookLevel, Candle } from './types'

export type WsStatus = 'connecting' | 'open' | 'offline'

type Key = string

interface Sub {
  channel: string
  instId: string
}

const URLS = ['wss://ws.okx.com/ws/v5/public', 'wss://ws.okx.com:8443/ws/v5/public', 'wss://wsaws.okx.com:8443/ws/v5/public']

export class OkxWS {
  private ws: WebSocket | null = null
  private subs = new Map<Key, Sub>()
  private urlIdx = 0
  private retry = 0
  private ping: number | null = null
  private reconnectTimer: number | null = null
  private stopped = false
  status: WsStatus = 'offline'

  onStatus: ((s: WsStatus) => void) | null = null
  onTicker: ((instId: string, data: any) => void) | null = null
  onBook: ((instId: string, bids: BookLevel[], asks: BookLevel[], ts: number, action: string) => void) | null = null
  onCandle: ((instId: string, bar: string, candle: Candle, confirmed: boolean) => void) | null = null
  onTrade: ((instId: string, price: number, size: number, side: string, ts: number) => void) | null = null

  start() {
    this.stopped = false
    this.connect()
  }

  private setStatus(s: WsStatus) {
    if (this.status !== s) {
      this.status = s
      this.onStatus?.(s)
    }
  }

  private connect() {
    if (this.stopped) return
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return
    this.setStatus('connecting')
    let ws: WebSocket
    try {
      ws = new WebSocket(URLS[this.urlIdx % URLS.length])
    } catch {
      this.scheduleReconnect()
      return
    }
    this.ws = ws
    const openedAt = Date.now()

    ws.onopen = () => {
      this.retry = 0
      this.setStatus('open')
      const args = Array.from(this.subs.values())
      if (args.length) ws.send(JSON.stringify({ op: 'subscribe', args }))
      if (this.ping) window.clearInterval(this.ping)
      this.ping = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          try {
            ws.send('ping')
          } catch {
            /* noop */
          }
        }
      }, 20000)
    }

    ws.onmessage = (ev) => {
      if (typeof ev.data !== 'string') return
      if (ev.data === 'pong') return
      let msg: any
      try {
        msg = JSON.parse(ev.data)
      } catch {
        return
      }
      if (msg.event === 'error') {
        // e.g. invalid channel; keep the socket alive
        console.warn('[okx-ws]', msg.msg)
        return
      }
      const arg = msg.arg
      if (!arg || !arg.channel || !msg.data) return
      const channel = String(arg.channel)
      const instId = String(arg.instId || '')
      if (channel === 'tickers') {
        this.onTicker?.(instId, msg.data[0])
      } else if (channel === 'books5' || channel === 'books') {
        const d = msg.data[0]
        if (!d) return
        const bids: BookLevel[] = (d.bids || []).map((r: string[]) => ({ price: Number(r[0]), size: Number(r[1]) }))
        const asks: BookLevel[] = (d.asks || []).map((r: string[]) => ({ price: Number(r[0]), size: Number(r[1]) }))
        this.onBook?.(instId, bids, asks, Number(d.ts || Date.now()), String(msg.action || 'snapshot'))
      } else if (channel.startsWith('candle')) {
        const bar = channel.slice(6)
        for (const k of msg.data) {
          this.onCandle?.(
            instId,
            bar,
            {
              time: Math.floor(Number(k[0]) / 1000),
              open: Number(k[1]),
              high: Number(k[2]),
              low: Number(k[3]),
              close: Number(k[4]),
              volume: Number(k[5]),
            },
            String(k[8]) === '1',
          )
        }
      } else if (channel === 'trades') {
        const d = msg.data[0]
        if (d) this.onTrade?.(instId, Number(d.px), Number(d.sz), String(d.side), Number(d.ts))
      }
    }

    ws.onclose = () => {
      if (this.ping) {
        window.clearInterval(this.ping)
        this.ping = null
      }
      this.ws = null
      this.setStatus('offline')
      if (Date.now() - openedAt < 1500) this.urlIdx++ // host unreachable: rotate
      this.scheduleReconnect()
    }

    ws.onerror = () => {
      try {
        ws.close()
      } catch {
        /* noop */
      }
    }
  }

  private scheduleReconnect() {
    if (this.stopped) return
    if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer)
    this.retry++
    const delay = Math.min(15000, 800 * Math.pow(1.6, Math.min(this.retry, 6)))
    this.reconnectTimer = window.setTimeout(() => this.connect(), delay)
  }

  subscribe(channel: string, instId: string) {
    const key = channel + ':' + instId
    if (this.subs.has(key)) return
    const sub = { channel, instId }
    this.subs.set(key, sub)
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ op: 'subscribe', args: [sub] }))
  }

  unsubscribe(channel: string, instId: string) {
    const key = channel + ':' + instId
    if (!this.subs.has(key)) return
    this.subs.delete(key)
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ op: 'unsubscribe', args: [{ channel, instId }] }))
  }

  stop() {
    this.stopped = true
    if (this.ping) window.clearInterval(this.ping)
    if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer)
    try {
      this.ws?.close()
    } catch {
      /* noop */
    }
    this.ws = null
    this.setStatus('offline')
  }
}
