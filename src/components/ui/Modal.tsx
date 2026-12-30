import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

type ModalProps = {
  title: string
  open: boolean
  onClose: () => void
  children: ReactNode
  className?: string
}

export function Modal({ title, open, onClose, children, className }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const headingId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      dialog.showModal()
      heading.current?.focus()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  return <dialog ref={ref} className={className} aria-labelledby={headingId}
    onCancel={(event) => { event.preventDefault(); onClose() }}>
    <section className="dialog-panel">
      <div className="dialog-heading">
        <h2 ref={heading} tabIndex={-1} id={headingId}>{title}</h2>
        <button type="button" className="icon-button" aria-label="Kapat" onClick={onClose}><X size={22} aria-hidden="true" /></button>
      </div>
      {children}
    </section>
  </dialog>
}

export function DetailDrawer(props: Omit<ModalProps, 'className'>) {
  return <Modal {...props} className="drawer" />
}

export function ConfirmDialog({ title, open, onClose, onConfirm, message, confirmLabel }: {
  title: string; open: boolean; onClose: () => void; onConfirm: () => void
  message: string; confirmLabel: string
}) {
  return <Modal title={title} open={open} onClose={onClose}>
    <p>{message}</p>
    <div className="dialog-actions">
      <button type="button" className="button button-secondary" onClick={onClose}>Vazgeç</button>
      <button type="button" className="button" onClick={onConfirm}>{confirmLabel}</button>
    </div>
  </Modal>
}

export function ChartFocusDialog(props: Omit<ModalProps, 'className'>) {
  return <Modal {...props} className="chart-focus-dialog" />
}