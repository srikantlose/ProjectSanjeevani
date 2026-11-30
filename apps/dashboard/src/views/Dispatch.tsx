import CorridorCard from '../components/CorridorCard'
import EtaBanner from '../components/EtaBanner'
import MapView from '../components/MapView'
import Stopwatch from '../components/Stopwatch'
import { useStore } from '../store'

function Dispatch() {
  const incidents = useStore((s) => s.incidents)

  // The board follows the most recent dispatch, the same one the map draws.
  // Without one, it falls back to the newest live candidate. Duplicate fires on
  // the same event still waiting for review never take over from a dispatch.
  const newestFirst = Object.values(incidents)
    .filter((i) => i.status !== 'REJECTED')
    .sort((a, b) => Date.parse(b.detected_at) - Date.parse(a.detected_at))
  const activeIncident = newestFirst.find((i) => i.dispatch) ?? newestFirst[0]

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[370px_1fr] gap-5 p-5 lg:h-full">
      <div className="flex flex-col gap-5 lg:overflow-y-auto lg:min-h-0 p-0.5 -m-0.5">
        <Stopwatch incident={activeIncident} />
        <EtaBanner incident={activeIncident} />
        <CorridorCard />
      </div>
      <div className="h-[60vh] lg:h-auto lg:min-h-0">
        <MapView />
      </div>
    </div>
  )
}

export default Dispatch
