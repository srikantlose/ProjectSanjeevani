import { Link } from 'react-router-dom'
import { DEMO_SPEEDS, restartDemo, setDemoSpeed, useDemo } from '../lib/demo'
import { Icon } from '../lib/display'
import { useStore } from '../store'

const REPO_URL = 'https://github.com/srikantlose/ProjectSanjeevani'

// Shown only in the hosted replay: says what the visitor is watching and
// gives them the controls for it.
export default function DemoBar() {
  const { speed, recordedAt, finished } = useDemo()
  const waiting = useStore((s) => Object.values(s.incidents).filter((i) => i.status === 'PENDING_VERIFICATION').length)
  const date = recordedAt
    ? new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(recordedAt))
    : null

  return (
    <div className="shrink-0 bg-gold-soft px-5 py-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px] text-ink z-40">
      <p className="m-0 flex items-start gap-2 min-w-[16rem] flex-1 leading-snug">
        <Icon name="replay" className="text-[18px] text-gold mt-px" />
        <span>
          <b className="font-semibold">Replay</b> of a recorded run{date ? ` from ${date}` : ''}: both demo cameras through the real
          detection engine and API. Alerts arrive on their own; you make the call.
        </span>
      </p>

      {waiting > 0 && (
        <Link to="/control" className="rounded-chip bg-saffron text-[#2a1600] px-3 py-1 font-semibold hover:brightness-105">
          {waiting} alert{waiting === 1 ? '' : 's'} waiting for you
        </Link>
      )}
      {finished && (
        <span className="flex items-center gap-1 font-semibold text-herb-ink">
          <Icon name="task_alt" className="text-[18px]" />
          Replay finished
        </span>
      )}

      <div role="group" aria-label="Replay speed" className="flex items-center gap-0.5 rounded-chip bg-card p-1">
        {DEMO_SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={speed === s}
            onClick={() => setDemoSpeed(s)}
            className={`rounded-chip px-2.5 py-0.5 font-semibold tabular cursor-pointer focus-visible:outline-2 focus-visible:outline-herb ${
              speed === s ? 'bg-herb text-on-herb' : 'text-ink-2 hover:text-ink'
            }`}
          >
            {s}×
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={restartDemo}
        className="flex items-center gap-1 rounded-chip bg-card px-3 py-1 font-semibold text-ink hover:shadow-card transition-shadow cursor-pointer focus-visible:outline-2 focus-visible:outline-herb"
      >
        <Icon name="restart_alt" className="text-[18px]" />
        Restart
      </button>
      <a href={REPO_URL} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-semibold text-herb-ink hover:underline">
        Source
        <Icon name="open_in_new" className="text-[15px]" />
      </a>
    </div>
  )
}
