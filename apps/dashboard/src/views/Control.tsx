import { useState } from 'react'
import FeedGrid from '../components/FeedGrid'
import IncidentDetail from '../components/IncidentDetail'
import IncidentFeed from '../components/IncidentFeed'

// Finalized in E8-T2 once the real scenario clips exist in data/processed/.
const SCENARIO_FILENAMES = ['scenario1_junction.mp4', 'scenario2_highway.mp4']

function Control() {
  const [selectedId, setSelectedId] = useState<string | null>(null)

  return (
    <div className="flex flex-col md:flex-row gap-gutter p-md h-full">
      <div className="w-full md:w-96 shrink-0 flex flex-col gap-md overflow-y-auto">
        <div>
          <div className="font-label-caps text-label-caps text-on-surface-variant uppercase tracking-wider mb-sm px-1">
            Camera Feeds
          </div>
          <FeedGrid filenames={SCENARIO_FILENAMES} />
        </div>
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="font-label-caps text-label-caps text-on-surface-variant uppercase tracking-wider mb-sm px-1">
            Active Incidents
          </div>
          <IncidentFeed onSelect={setSelectedId} selectedId={selectedId} />
        </div>
      </div>

      <div className="flex-1 min-w-0 overflow-y-auto">
        {selectedId ? (
          <IncidentDetail incidentId={selectedId} />
        ) : (
          <div className="h-full flex items-center justify-center text-on-surface-variant border border-dashed border-outline-variant rounded">
            <div className="flex flex-col items-center gap-sm">
              <span className="material-symbols-outlined text-[40px]">touch_app</span>
              <p className="font-body-base text-body-base">Select an incident to review the why panel and verify it.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Control
