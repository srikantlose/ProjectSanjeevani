import { useEffect, useState } from 'react'
import { fetchJunctions, type JunctionRecord } from '../lib/api'
import { Card, CardTitle, Icon } from '../lib/display'
import { useStore } from '../store'

// The junctions on the active route, and which of them are holding green for
// the ambulance right now.
function CorridorCard() {
  const corridor = useStore((s) => s.corridor)
  const [junctions, setJunctions] = useState<JunctionRecord[]>([])

  useEffect(() => {
    fetchJunctions()
      .then(setJunctions)
      .catch((err) => console.error('fetchJunctions failed', err))
  }, [])

  const rows = Object.entries(corridor).map(([id, state]) => ({
    id,
    state,
    name: junctions.find((j) => j.id === id)?.name ?? id,
  }))
  const green = rows.filter((r) => r.state === 'GREEN').length

  return (
    <Card>
      <CardTitle
        icon="traffic"
        aside={rows.length > 0 && <span className="text-[13px] font-semibold text-herb">{green} held green</span>}
      >
        Green corridor
      </CardTitle>
      {rows.length === 0 ? (
        <p className="m-0 text-[14px] text-ink-3">Signals along the ambulance's route turn green just ahead of it and go back to normal once it passes.</p>
      ) : (
        <ul className="flex flex-col gap-1 m-0 p-0 list-none">
          {rows.map((r) => (
            <li key={r.id} className={`flex items-center gap-3 rounded-[12px] px-3 py-2 ${r.state === 'GREEN' ? 'bg-herb-soft' : ''}`}>
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${r.state === 'GREEN' ? 'bg-herb live-dot' : 'bg-ink-3/50'}`} />
              <span className={`flex-1 text-[14.5px] ${r.state === 'GREEN' ? 'font-semibold text-herb-ink' : 'text-ink-2'}`}>{r.name}</span>
              <span className={`flex items-center gap-1 text-[12.5px] ${r.state === 'GREEN' ? 'text-herb-ink' : 'text-ink-3'}`}>
                {r.state === 'GREEN' ? (
                  <>
                    <Icon name="check" className="text-[15px]" />
                    Green
                  </>
                ) : (
                  'Normal'
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

export default CorridorCard
