import { useEffect, useRef, useState } from 'react'
import { Badge, severityDisplay } from '../lib/display'
import { useStore } from '../store'

function Hospital() {
  const hospitalAlerts = useStore((s) => s.hospitalAlerts)
  const receivedAtRef = useRef<Record<string, number>>({})
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    for (const alert of hospitalAlerts) {
      if (!(alert.dispatch_id in receivedAtRef.current)) {
        receivedAtRef.current[alert.dispatch_id] = Date.now()
      }
    }
  }, [hospitalAlerts])

  return (
    <div className="flex flex-col gap-md p-md">
      <h1 className="font-headline-md text-headline-md text-on-background">Hospital Console</h1>

      {hospitalAlerts.length === 0 ? (
        <p className="text-on-surface-variant text-sm">No incoming pre-alerts yet.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-md">
          {hospitalAlerts.map((alert) => {
            const receivedAt = receivedAtRef.current[alert.dispatch_id] ?? now
            const remainingSeconds = Math.max(0, Math.round(alert.eta_seconds - (now - receivedAt) / 1000))
            const severity = severityDisplay(alert.severity)

            return (
              <div
                key={alert.dispatch_id}
                className={`bg-surface-container-lowest border border-outline-variant rounded p-md flex flex-col gap-sm border-l-4 ${severity.borderClass}`}
              >
                <div className="flex justify-between items-start">
                  <h2 className="font-headline-md text-[20px] font-bold text-on-surface m-0">{alert.hospital_name}</h2>
                  <Badge tone={severity} />
                </div>
                <p className="font-body-base text-body-base text-on-surface-variant">{alert.incident_type}</p>
                <div className="mt-sm pt-sm border-t border-outline-variant flex items-end gap-xs">
                  <span className="font-stat-lg text-stat-lg text-on-surface leading-none">{remainingSeconds}s</span>
                  <span className="text-on-surface-variant text-sm mb-1">to arrival</span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default Hospital
