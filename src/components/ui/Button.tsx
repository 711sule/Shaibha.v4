import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { classNames } from '../../utils/classNames'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode
  variant?: 'primary' | 'ghost' | 'outline'
}

export function Button({ children, variant = 'primary', className, ...props }: ButtonProps) {
  return (
    <button
      className={classNames(
        'inline-flex min-h-11 items-center justify-center rounded-2xl px-5 py-3 text-base font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60',
        variant === 'primary' && 'bg-gradient-to-r from-emerald-700 to-emerald-600 text-white shadow-lg shadow-emerald-600/20 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-emerald-600/25',
        variant === 'outline' && 'border border-slate-300 bg-white text-slate-900 hover:border-slate-400 hover:bg-white hover:text-slate-950 dark:border-slate-600 dark:bg-[#0f172a] dark:text-slate-100 dark:hover:border-slate-500 dark:hover:bg-slate-800',
        variant === 'ghost' && 'bg-transparent text-slate-900 hover:bg-white hover:text-slate-950 dark:text-slate-100 dark:hover:bg-slate-800 dark:hover:text-white',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
