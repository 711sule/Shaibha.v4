import type { TextareaHTMLAttributes } from 'react'
import { classNames } from '../../utils/classNames'

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
}

export function Textarea({ label, className, ...props }: TextareaProps) {
  return (
    <label className="grid gap-2 text-sm text-slate-700">
      {label && <span>{label}</span>}
      <textarea
        className={classNames(
          'min-h-[140px] w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3.5 text-base font-medium text-slate-900 outline-none transition focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100',
          className,
        )}
        {...props}
      />
    </label>
  )
}
