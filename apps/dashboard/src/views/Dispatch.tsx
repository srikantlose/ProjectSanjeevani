import EtaBanner from '../components/EtaBanner'
import MapView from '../components/MapView'
import Stopwatch from '../components/Stopwatch'
import { useStore } from '../store'

function Dispatch() {
  const incidents = useStore((s) => s.incidents)

  const activeIncident = Object.values(incidents).sort(
    (a, b) => Date.parse(b.detected_at) - Date.parse(a.detected_at),
  )[0]

  return (
    <div className="flex flex-col gap-md p-md h-full">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-sm shrink-0">
        <Stopwatch incident={activeIncident} />
        <EtaBanner incident={activeIncident} />
      </div>
      <div className="flex-1 min-h-0">
        <MapView />
      </div>
    </div>
  )
}

export default Dispatch
