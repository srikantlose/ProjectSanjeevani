import { Card, Icon, minutesSeconds } from '../lib/display'
import { useStore } from '../store'
import type { AmbulanceState, Incident } from '../types/events'

const STEPS: { state: AmbulanceState; label: string }[] = [
  { state: 'TO_SCENE', label: 'To scene' },
  { state: 'AT_SCENE', label: 'At scene' },
  { state: 'TO_HOSPITAL', label: 'To hospital' },
  { state: 'ARRIVED', label: 'Handed over' },
]

function Steps({ current }: { current: AmbulanceState }) {
  const at = STEPS.findIndex((s) => s.state === current)
  return (
    <ol className="grid grid-cols-4 m-0 p-0 list-none">
      {STEPS.map((step, i) => {
        const done = i < at || current === 'ARRIVED'
        const now = i === at && current !== 'ARRIVED'
        return (
          <li key={step.state} className="relative flex flex-col items-center gap-1.5 text-center">
            {i > 0 && <span className={`absolute top-[9px] right-1/2 w-full h-[3px] rounded-full ${i <= at ? 'bg-herb' : 'bg-line'}`} />}
            <span
              className={`relative z-10 w-[21px] h-[21px] rounded-full grid place-items-center ${
                done ? 'bg-herb text-on-herb' : now ? 'bg-saffron ring-4 ring-saffron-soft' : 'bg-card border-[3px] border-line'
              }`}
            >
              {done && <Icon name="check" className="text-[14px]" />}
            </span>
            <span className={`text-[12px] leading-tight ${now ? 'text-ink font-semibold' : 'text-ink-3'}`}>{step.label}</span>
          </li>
        )
      })}
    </ol>
  )
}

function EtaBanner({ incident }: { incident?: Incident }) {
  const ambulances = useStore((s) => s.ambulances)
  const dispatch = incident?.dispatch

  if (!dispatch) {
    return (
      <Card className="flex items-center gap-4">
        <span className="w-12 h-12 shrink-0 rounded-[15px] grid place-items-center bg-sunken text-ink-3">
          <Icon name="ambulance" className="text-[26px]" />
        </span>
        <div className="flex flex-col gap-0.5">
          <span className="font-display font-semibold text-[18px] text-ink">No ambulance on the road</span>
          <span className="text-[13.5px] text-ink-3">Confirm an incident in the control room to send one.</span>
        </div>
      </Card>
    )
  }

  const live = ambulances[dispatch.ambulance_id]
  const state = live?.state ?? 'TO_SCENE'
  const etaSeconds = live?.eta_seconds ?? dispatch.eta_seconds
  const destination = state === 'TO_SCENE' ? 'to the scene' : state === 'TO_HOSPITAL' ? `to ${dispatch.hospital_name}` : null

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <span className="w-12 h-12 shrink-0 rounded-[15px] grid place-items-center bg-saffron text-[#2a1600]">
          <Icon name="ambulance" className="text-[26px]" />
        </span>
        <div className="flex-1 min-w-0">
          <span className="block font-display font-semibold text-[18px] leading-tight text-ink">Ambulance {dispatch.ambulance_id}</span>
          <span className="block text-[13.5px] leading-snug text-ink-3">Bound for {dispatch.hospital_name}</span>
        </div>
      </div>

      {destination ? (
        <div className="flex items-baseline gap-2">
          <span className="font-semibold text-[40px] leading-none text-ink tabular">{minutesSeconds(etaSeconds)}</span>
          <span className="text-ink-2 text-[15px]">min {destination}</span>
        </div>
      ) : (
        <span className="font-display font-semibold text-[20px] text-ink">{state === 'AT_SCENE' ? 'Crew with the patient' : 'Patient handed over'}</span>
      )}

      <Steps current={state} />
    </Card>
  )
}

export default EtaBanner
