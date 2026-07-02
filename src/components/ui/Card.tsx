import type { ReactNode } from 'react'
import { classNames } from '../../utils/classNames'

interface CardProps {
  children: ReactNode
  className?: string
}

export function Card({ children, className }: CardProps) {
  return (
    <div className={classNames('rounded-[28px] border border-slate-200/80 bg-white p-6 text-slate-900 shadow-[0_18px_45px_rgba(15,23,42,0.08)] backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_24px_55px_rgba(15,23,42,0.12)] dark:border-slate-700/80 dark:bg-[#0f172a] dark:text-slate-100 sm:p-7', className)}>
      {children}
    </div>
  )
}
