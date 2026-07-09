import type { ReactNode } from 'react'

interface TableProps {
  headers: string[]
  children: ReactNode
}

export function Table({ headers, children }: TableProps) {
  return (
    <div className="overflow-hidden rounded-[24px] border border-slate-200/80 bg-white text-slate-900 shadow-[0_18px_45px_rgba(15,23,42,0.06)] dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-100">
      <div className="overflow-x-auto">
        <table className="min-w-[720px] w-full text-left text-[0.95rem] text-slate-900 dark:text-slate-200">
          <thead className="bg-white dark:bg-slate-800/90">
            <tr>
              {headers.map((header) => (
                <th key={header} className="px-4 py-4 text-[0.9rem] font-semibold uppercase tracking-[0.12em] text-slate-900 dark:text-slate-300">
                  {header}
                </th>
              ))}
              <th className="px-4 py-4 text-right text-[0.9rem] font-semibold uppercase tracking-[0.12em] text-slate-900 dark:text-slate-300">Actions</th>
            </tr>
          </thead>
          <tbody>
            {children}
          </tbody>
        </table>
      </div>
    </div>
  )
}
