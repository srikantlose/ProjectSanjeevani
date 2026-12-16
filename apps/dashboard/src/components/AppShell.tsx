import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { IS_DEMO } from '../lib/demo'
import { Icon, istTime } from '../lib/display'
import { useNow } from '../lib/time'
import { useStore } from '../store'
import DemoBar from './DemoBar'
import Logo from './Logo'

const THEME_KEY = 'sanjeevani-theme'

const NAV_ITEMS = [
  { to: '/control', label: 'Control room', icon: 'videocam' },
  { to: '/dispatch', label: 'Dispatch', icon: 'ambulance' },
  { to: '/hospital', label: 'Hospital', icon: 'local_hospital' },
  { to: '/metrics', label: 'Performance', icon: 'monitoring' },
]

const LINK = {
  open: { label: 'Live', dot: 'bg-herb', pill: 'bg-herb-soft text-herb-ink' },
  connecting: { label: 'Connecting', dot: 'bg-saffron', pill: 'bg-saffron-soft text-saffron-ink' },
  closed: { label: 'Offline', dot: 'bg-alert', pill: 'bg-alert-soft text-alert-ink' },
} as const

const REPLAY = { label: 'Replay', dot: 'bg-gold', pill: 'bg-gold-soft text-ink' }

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

function IstClock() {
  const now = useNow()
  return (
    <span className="hidden sm:flex items-baseline gap-1.5 text-ink-2">
      <span className="font-display font-semibold text-[18px] text-ink tabular">{istTime(now, true)}</span>
      <span className="text-[13px]">IST</span>
    </span>
  )
}

export default function AppShell() {
  const wsStatus = useStore((s) => s.wsStatus)
  const { isDark, toggle } = useTheme()
  const link = IS_DEMO && wsStatus === 'open' ? REPLAY : (LINK[wsStatus] ?? LINK.closed)

  return (
    <div className="bg-canvas text-ink font-body h-screen flex flex-col overflow-hidden">
      <header className="shrink-0 h-[72px] px-5 flex items-center justify-between gap-4 bg-card shadow-card z-50">
        <div className="flex items-center gap-3 min-w-0">
          <Logo size={40} />
          <div className="flex flex-col leading-none min-w-0">
            <span className="flex items-baseline gap-2">
              <span className="font-display font-bold text-[24px] text-ink">Sanjeevani</span>
              <span className="font-display font-semibold text-[16px] text-herb" lang="kn">
                ಸಂಜೀವನಿ
              </span>
            </span>
            <span className="text-[13px] text-ink-3 mt-1 truncate">Golden-hour response · Bengaluru</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <IstClock />
          <span className={`flex items-center gap-2 rounded-chip px-3 py-1.5 text-[13px] font-semibold ${link.pill}`}>
            <span className={`w-2 h-2 rounded-full ${link.dot} ${wsStatus === 'open' ? 'live-dot' : ''}`} />
            {link.label}
          </span>
          <button
            type="button"
            onClick={toggle}
            className="w-10 h-10 grid place-items-center rounded-full bg-card-2 text-ink-2 hover:text-ink hover:bg-sunken transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-herb"
            aria-label={isDark ? 'Switch to day shift (light)' : 'Switch to night shift (dark)'}
            title={isDark ? 'Day shift' : 'Night shift'}
          >
            <Icon name={isDark ? 'light_mode' : 'dark_mode'} className="text-[20px]" />
          </button>
        </div>
      </header>
      {IS_DEMO && <DemoBar />}

      <div className="flex flex-1 overflow-hidden">
        <nav className="hidden md:flex flex-col justify-between w-60 shrink-0 p-4 overflow-y-auto">
          <ul className="flex flex-col gap-1.5 m-0 p-0 list-none">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-tile px-4 py-3 text-[16px] font-semibold transition-colors ${
                      isActive ? 'bg-herb text-on-herb shadow-card' : 'text-ink-2 hover:bg-card hover:text-ink'
                    }`
                  }
                >
                  <Icon name={item.icon} className="text-[22px]" />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>

          <div className="rounded-card bg-gold-soft p-4 flex flex-col gap-1.5">
            <span className="flex items-center gap-1.5 font-display font-semibold text-[16px] text-ink">
              <Icon name="hourglass_top" className="text-[18px] text-gold" />
              The golden hour
            </span>
            <p className="m-0 text-[13.5px] leading-snug text-ink-2">
              A crash victim's odds are best if care starts within the first 60 minutes. Every screen here exists to spend fewer of them.
            </p>
          </div>
        </nav>

        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
