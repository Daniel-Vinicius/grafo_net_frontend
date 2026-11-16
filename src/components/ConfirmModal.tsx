import ActionButton from './ActionButton'
import Modal from './Modal'

interface Props {
  title: string
  message: string
  busy?: boolean
  onCancel: () => void
  onConfirm: () => void
}

export default function ConfirmModal({ title, message, busy = false, onCancel, onConfirm }: Props) {
  return <Modal labelledBy="confirm-title" onClose={busy ? () => undefined : onCancel}>
    <div className="confirm-dialog">
      <span className="confirm-icon" aria-hidden="true">!</span>
      <h2 id="confirm-title">{title}</h2>
      <p>{message}</p>
      <div className="modal-actions">
        <ActionButton label="Remover" icon="trash" variant="danger" busy={busy} busyLabel="Removendo" onClick={onConfirm} />
      </div>
    </div>
  </Modal>
}
