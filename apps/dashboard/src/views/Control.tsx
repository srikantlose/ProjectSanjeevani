import { useState } from 'react'
import FeedGrid, { type CameraFeed } from '../components/FeedGrid'
import IncidentDetail from '../components/IncidentDetail'
import IncidentFeed from '../components/IncidentFeed'
import Logo from '../components/Logo'
import { SectionHeading } from '../lib/display'
import { useStore } from '../store'

// The two demo cameras; files are served from data/processed via /scenario_media.
const CAMERAS: CameraFeed[] = [
  { file: 'scenario1_junction.mp4', place: 'Trinity Circle', kind: 'City junction' },
  { file: 'scenario2_highway.mp4', place: 'Hebbal flyover, NH-44', kind: 'Highway' },
]

function Control() {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const incidents = useStore((s) => s.incidents)
  const all = Object.values(incidents)
  const waiting = all.filter((i) => i.status === 'PENDING_VERIFICATION').length
  const handled = all.filter((i) => i.status !== 'PENDING_VERIFICATION' && i.status !== 'REJECTED').length

  return (
    <div className="flex flex-col lg:flex-row gap-5 p-5 h-full">
      <div className="w-full lg:w-[380px] shrink-0 flex flex-col gap-5 lg:min-h-0">
        <section className="shrink-0">
          <SectionHeading aside={<span className="text-[13px] text-ink-3">{CAMERAS.length} live</span>}>Cameras</SectionHeading>
          <FeedGrid cameras={CAMERAS} />
        </section>
        <section className="flex-1 min-h-0 flex flex-col">
          <SectionHeading
            aside={
              waiting > 0 ? (
                <span className="rounded-chip bg-saffron-soft text-saffron-ink px-2.5 py-1 text-[13px] font-semibold">{waiting} to review</span>
              ) : (
                <span className="text-[13px] text-ink-3">{handled ? `${handled} handled` : 'None waiting'}</span>
              )
            }
          >
            Incidents
          </SectionHeading>
          <IncidentFeed onSelect={setSelectedId} selectedId={selectedId} />
        </section>
      </div>

      <div className="flex-1 min-w-0 lg:overflow-y-auto">
        {selectedId ? (
          <IncidentDetail incidentId={selectedId} />
        ) : (
          <div className="h-full min-h-[420px] rounded-card bg-card/60 border-2 border-dashed border-line flex items-center justify-center p-8">
            <div className="flex flex-col items-center text-center gap-3 max-w-sm">
              <div className="p-4 rounded-full bg-herb-soft">
                <Logo size={56} />
              </div>
              <h2 className="font-display font-semibold text-[22px] text-ink m-0">
                {all.length ? 'Pick an incident to review' : 'All quiet on the cameras'}
              </h2>
              <p className="m-0 text-ink-2">
                {all.length
                  ? 'Watch the evidence clip, see why it was flagged, and decide in one tap.'
                  : 'When the engine spots a crash, a crowd gathering or a vehicle stopped in a live lane, it appears on the left within seconds.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Control
