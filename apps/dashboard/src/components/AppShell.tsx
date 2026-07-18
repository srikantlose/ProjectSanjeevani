import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useStore } from '../store'

const THEME_KEY = 'sanjeevani-theme'

const NAV_ITEMS = [
  { to: '/control', label: 'Control Room', icon: 'dashboard' },
  { to: '/dispatch', label: 'Dispatch', icon: 'ambulance' },
  { to: '/hospital', label: 'Hospital', icon: 'local_hospital' },
  { to: '/metrics', label: 'Metrics', icon: 'analytics' },
]

const WS_TONE: Record<string, string> = {
  open: 'bg-tertiary-fixed-dim',
  connecting: 'bg-secondary',
  closed: 'bg-error',
}

function useTheme() {
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'))

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light')
    } catch {
      /* localStorage unavailable -- theme just won't persist across reloads */
    }
  }, [isDark])

  return { isDark, toggle: () => setIsDark((d) => !d) }
}

export default function AppShell() {
  const wsStatus = useStore((s) => s.wsStatus)
  const { isDark, toggle } = useTheme()

  return (
    <div className="bg-background text-on-background font-body-base antialiased h-screen flex flex-col overflow-hidden">
      <header className="w-full shrink-0 border-b border-outline-variant bg-surface flex items-center justify-between h-16 px-md z-50">
        <div className="flex items-center gap-sm">
          <span className="material-symbols-outlined text-primary text-[32px]">emergency</span>
          <span className="font-headline-md text-headline-md font-bold text-primary">Sanjeevani Command</span>
        </div>
        <div className="flex items-center gap-md">
          <div className="flex items-center gap-xs font-label-caps text-label-caps text-on-surface-variant uppercase">
            <span className={`w-2 h-2 rounded-full ${WS_TONE[wsStatus] ?? 'bg-outline'}`} />
            ws: {wsStatus}
          </div>
          <button
            type="button"
            onClick={toggle}
            className="p-sm rounded-full text-on-surface-variant hover:bg-surface-container-high transition-colors cursor-pointer"
            aria-label="Toggle color theme"
          >
            <span className="material-symbols-outlined">{isDark ? 'light_mode' : 'dark_mode'}</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <nav className="hidden md:flex flex-col w-64 shrink-0 py-lg border-r border-outline-variant bg-surface overflow-y-auto">
          <ul className="flex flex-col gap-1 px-sm">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-sm px-md py-sm rounded transition-colors ${
                      isActive
                        ? 'text-secondary bg-surface-container-high font-bold border-r-2 border-secondary'
                        : 'text-on-surface-variant hover:bg-surface-container-low'
                    }`
                  }
                >
                  <span className="material-symbols-outlined">{item.icon}</span>
                  <span className="font-body-bold text-body-bold">{item.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <main className="flex-1 overflow-y-auto bg-surface-container-low">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
