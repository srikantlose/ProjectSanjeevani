import { useEffect, useRef } from 'react'
import { Card, Icon, incidentTypeDisplay, istTime, minutesSeconds, Pill, severityDisplay } from '../lib/display'
import { clock } from '../lib/clock'
import { useNow } from '../lib/time'
import { useStore } from '../store'

function Hospital() {
  const hospitalAlerts = useStore((s) => s.hospitalAlerts)
  const receivedAtRef = useRef<Record<string, number>>({})
  const now = useNow()

  useEffect(() => {
    if (hospitalAlerts.length === 0) receivedAtRef.current = {} // board cleared (a replay restart)
    for (const alert of hospitalAlerts) {
      if (!(alert.dispatch_id in receivedAtRef.current)) {
        receivedAtRef.current[alert.dispatch_id] = clock.now()
      }
    }
  }, [hospitalAlerts])

  // Soonest arrival first: that's the patient the team must be ready for next.
  const arrivalAt = (a: (typeof hospitalAlerts)[number]) => (receivedAtRef.current[a.dispatch_id] ?? now) + a.eta_seconds * 1000
  const alerts = [...hospitalAlerts].sort((a, b) => arrivalAt(a) - arrivalAt(b))

  return (
    <div className="flex flex-col gap-5 p-5 max-w-6xl">
      <header className="px-1">
        <h1 className="font-display font-bold text-[30px] leading-tight text-ink m-0">Incoming patients</h1>
        <p className="m-0 mt-1 text-ink-2 max-w-2xl">
          Each pre-alert arrives when the ambulance reaches the scene, with the likely injury and the drive time, so the trauma team can be ready at the door.
        </p>
      </header>

      {alerts.length === 0 ? (
        <Card className="flex items-center gap-4 max-w-xl">
          <span className="w-14 h-14 shrink-0 rounded-[18px] grid place-items-center bg-herb-soft text-herb">
            <Icon name="local_hospital" className="text-[30px]" />
          </span>
          <div>
            <span className="block font-display font-semibold text-[19px] text-ink">No patients on the way</span>
            <span className="block text-[14px] text-ink-3">You'll see one here the moment a crew picks someone up.</span>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {alerts.map((alert) => {
            const receivedAt = receivedAtRef.current[alert.dispatch_id] ?? now
            const remaining = Math.max(0, Math.round(alert.eta_seconds - (now - receivedAt) / 1000))
            const progress = alert.eta_seconds > 0 ? 1 - remaining / alert.eta_seconds : 1
            const severity = severityDisplay(alert.severity)
            const type = incidentTypeDisplay(alert.incident_type)

            return (
              <Card key={alert.dispatch_id} className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-3">
                  <span className={`w-12 h-12 shrink-0 rounded-[15px] grid place-items-center ${severity.solid}`}>
                    <Icon name={type.icon} className="text-[26px]" />
                  </span>
                  <Pill tone={severity} />
                </div>
                <div className="-mt-1">
                  <h2 className="font-display font-semibold text-[20px] leading-tight text-ink m-0">{type.label}</h2>
                  <span className="block text-[14px] leading-snug text-ink-3 mt-0.5">For {alert.hospital_name}</span>
                </div>

                {remaining > 0 ? (
                  <div className="flex items-baseline gap-2">
                    <span className="font-semibold text-[44px] leading-none text-ink tabular">{minutesSeconds(remaining)}</span>
                    <span className="text-ink-2 text-[15px]">min to arrival</span>
                  </div>
                ) : (
                  <span className="flex items-center gap-2 font-display font-semibold text-[24px] text-alert">
                    <Icon name="notifications_active" className="text-[26px]" />
                    Arriving now
                  </span>
                )}

                <div className="h-2 rounded-full bg-herb-soft overflow-hidden" title={`${Math.round(progress * 100)}% of the drive done`}>
                  <div className="h-full rounded-full bg-herb transition-[width] duration-1000 ease-linear" style={{ width: `${progress * 100}%` }} />
                </div>

                <div className="flex justify-between text-[13px] text-ink-3">
                  <span>Alert {istTime(receivedAt)} IST</span>
                  <span>Expected {istTime(receivedAt + alert.eta_seconds * 1000)} IST</span>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default Hospital
