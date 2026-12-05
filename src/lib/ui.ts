import type { Side } from './types'

export type Tab = 'trade' | 'market' | 'assets'

export interface CardData {
  instId: string
  side: Side
  leverage: number
  pnl: number
  roi: number
  entry: number
  exit: number
  openedAt: number
  closedAt?: number
  reason?: string
}

export interface ConfirmData {
  title: string
  body: string
  confirmText?: string
  danger?: boolean
  action: () => void
}

class UIStore {
  tab: Tab = 'trade'
  symbolOpen = false
  levOpen = false
  editPos: string | null = null
  partialPos: string | null = null
  card: CardData | null = null
  confirm: ConfirmData | null = null
  fillPrice: number | null = null
  fillSeq = 0
  version = 0
  private listeners = new Set<() => void>()

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  getVersion = () => this.version

  patch(p: Partial<Omit<UIStore, 'version' | 'listeners' | 'subscribe' | 'getVersion' | 'patch'>>) {
    Object.assign(this, p)
    this.version++
    this.listeners.forEach((l) => l())
  }

  usePrice(p: number) {
    this.fillPrice = p
    this.fillSeq++
    this.version++
    this.listeners.forEach((l) => l())
  }
}

export const ui = new UIStore()
