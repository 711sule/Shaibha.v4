import { Component, type ErrorInfo, type ReactNode } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
}

export class AppErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('App crashed:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-white px-6 py-10 text-center text-slate-900 dark:bg-slate-950 dark:text-slate-100">
          <div className="max-w-md space-y-4 rounded-[28px] border border-slate-200 bg-slate-50 p-8 shadow-soft dark:border-slate-700 dark:bg-slate-900">
            <p className="text-sm font-semibold uppercase tracking-[0.3em] text-emerald-600">Shaibah Warsha</p>
            <h1 className="text-2xl font-semibold">Something went wrong</h1>
            <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
              The app hit an unexpected issue. Please refresh the page or return later.
            </p>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

export function AppLoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-white px-6 py-10 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="flex w-full max-w-md flex-col items-center gap-4 rounded-[32px] border border-slate-200 bg-slate-50 p-8 text-center shadow-soft dark:border-slate-700 dark:bg-slate-900">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg shadow-emerald-600/20">
          <span className="text-xl font-semibold">SW</span>
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-semibold">Shaibah Warsha</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">Preparing your workspace…</p>
        </div>
      </div>
    </div>
  )
}
