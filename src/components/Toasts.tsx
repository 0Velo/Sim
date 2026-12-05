import { useSimTick } from '../hooks'
import { sim } from '../lib/sim'

export function Toasts() {
  useSimTick()
  if (!sim.toasts.length) return null
  return (
    <div className="toast-stack">
      {sim.toasts.map((t) => (
        <div key={t.id} className={'toast ' + t.kind}>
          {t.text}
        </div>
      ))}
    </div>
  )
}
