import { useEffect } from 'react'
import { Button } from './Button'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return

    const previousBodyOverflow = document.body.style.overflow
    const previousBodyTouchAction = document.body.style.touchAction
    const previousHtmlOverflow = document.documentElement.style.overflow
    const previousHtmlTouchAction = document.documentElement.style.touchAction
    const previousBodyPaddingRight = document.body.style.paddingRight

    document.body.classList.add('modal-open')
    document.documentElement.classList.add('modal-open')
    document.body.style.overflow = 'hidden'
    document.body.style.touchAction = 'none'
    document.documentElement.style.overflow = 'hidden'
    document.documentElement.style.touchAction = 'none'

    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`
    }

    return () => {
      document.body.classList.remove('modal-open')
      document.documentElement.classList.remove('modal-open')
      document.body.style.overflow = previousBodyOverflow
      document.body.style.touchAction = previousBodyTouchAction
      document.documentElement.style.overflow = previousHtmlOverflow
      document.documentElement.style.touchAction = previousHtmlTouchAction
      document.body.style.paddingRight = previousBodyPaddingRight
    }
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4" onMouseDown={onCancel}>
      <div className="my-4 w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-[32px] bg-white p-8 text-slate-900 shadow-soft dark:bg-slate-900 dark:text-slate-100" onMouseDown={(event) => event.stopPropagation()}>
        <div className="space-y-4">
          <div>
            <h3 className="text-xl font-semibold text-slate-900">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
            <Button variant="ghost" onClick={onCancel} className="w-full sm:w-auto">
              {cancelLabel}
            </Button>
            <Button variant="primary" onClick={onConfirm} className="w-full sm:w-auto">
              {confirmLabel}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
