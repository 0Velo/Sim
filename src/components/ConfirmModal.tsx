import { ui } from '../lib/ui'
import { Modal } from './Modal'

export function ConfirmModal() {
  const c = ui.confirm
  if (!c) return null
  return (
    <Modal
      title={c.title}
      onClose={() => ui.patch({ confirm: null })}
      footer={
        <>
          <button className="btn ghost" onClick={() => ui.patch({ confirm: null })}>
            취소
          </button>
          <button
            className={'btn ' + (c.danger ? 'red' : 'primary')}
            onClick={() => {
              const action = c.action
              ui.patch({ confirm: null })
              action()
            }}
          >
            {c.confirmText ?? '확인'}
          </button>
        </>
      }
    >
      <div className="modal-body">
        <div style={{ fontSize: 12.5, color: '#c7cdd6', lineHeight: 1.6 }}>{c.body}</div>
      </div>
    </Modal>
  )
}
