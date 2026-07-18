import { API_BASE } from '../lib/api'

interface FeedGridProps {
  filenames: string[]
}

function FeedGrid({ filenames }: FeedGridProps) {
  return (
    <div className="grid grid-cols-1 gap-sm">
      {filenames.map((filename) => (
        <div key={filename} className="bg-surface-container-lowest border border-outline-variant rounded overflow-hidden">
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <video src={`${API_BASE}/scenario_media/${filename}`} autoPlay muted loop className="w-full block" />
          <div className="px-sm py-xs font-label-caps text-label-caps text-on-surface-variant uppercase border-t border-outline-variant">
            {filename}
          </div>
        </div>
      ))}
    </div>
  )
}

export default FeedGrid
