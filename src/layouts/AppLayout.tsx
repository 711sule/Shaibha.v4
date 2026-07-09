import { useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { Footer } from './Footer'
import { useLanguage } from '../context/LanguageContext'
import { loadSettings } from '../services/entryService'

export function AppLayout() {
  const { dir } = useLanguage()

  useEffect(() => {
    const settings = loadSettings()
    document.documentElement.classList.toggle('app-large-text', settings.largeText)
  }, [])

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-white text-slate-900 transition-colors duration-200 dark:bg-[#020617] dark:text-slate-100" dir={dir}>
      <Topbar />
      <div className="mx-auto flex min-h-[calc(100vh-88px)] w-full max-w-[1560px] flex-col gap-4 px-3 py-4 sm:px-4 sm:py-5 lg:flex-row lg:items-start lg:gap-6 lg:px-6 lg:py-6">
        <Sidebar />
        <main className="flex-1 min-w-0 overflow-x-hidden">
          <div className="mx-auto w-full max-w-full min-w-0">
            <Outlet />
          </div>
        </main>
      </div>
      <Footer />
    </div>
  )
}
