import { useEffect, useRef } from 'react'
import { ui } from '../lib/ui'
import { sim } from '../lib/sim'
import { drawPnlCard, symbolOf } from '../lib/card'
import { Modal } from './Modal'
import { Download } from './icons'
import { fmtPct, fmtSigned } from '../lib/format'

export function PnlCardModal() {
  const data = ui.card
  const ref = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    if (data && ref.current) drawPnlCard(ref.current, data)
  }, [data])

  if (!data) return null

  const download = () => {
    const canvas = ref.current
    if (!canvas) return
    canvas.toBlob((blob) => {
      if (!blob) return
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `bitback-${symbolOf(data.instId)}-${data.roi >= 0 ? 'win' : 'loss'}-${Date.now()}.png`
      document.body.appendChild(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 4000)
    }, 'image/png')
  }

  const copy = async () => {
    const text = `[BITBACK SIM] ${symbolOf(data.instId)} ${data.side === 'long' ? '롱' : '숏'} ${data.leverage}x
ROI ${fmtPct(data.roi)} · 손익 ${fmtSigned(data.pnl)} USDT
진입 ${data.entry} → 청산 ${data.exit}
discord.gg/bitback`
    try {
      await navigator.clipboard.writeText(text)
      sim.toast('인증 문구를 복사했습니다')
    } catch {
      /* ignore */
    }
  }

  return (
    <Modal
      title="수익률 인증 카드"
      onClose={() => ui.patch({ card: null })}
      footer={
        <>
          <button className="btn ghost" onClick={copy}>
            텍스트 복사
          </button>
          <button className="btn primary" onClick={download}>
            <Download size={14} style={{ verticalAlign: -2, marginRight: 4 }} />
            이미지 저장
          </button>
        </>
      }
    >
      <div className="modal-body">
        <div className="pnl-preview">
          <canvas ref={ref} style={{ width: '100%' }} />
        </div>
        <div className="dim" style={{ fontSize: 10.5, textAlign: 'center' }}>
          이미지로 저장해 디스코드·SNS에 공유할 수 있습니다.
        </div>
      </div>
    </Modal>
  )
}
