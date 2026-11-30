import { API_BASE } from '../lib/api'

export interface CameraFeed {
  file: string
  place: string
  kind: string
}

function FeedGrid({ cameras }: { cameras: CameraFeed[] }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {cameras.map((cam) => (
        <figure key={cam.file} className="relative m-0 rounded-tile overflow-hidden shadow-card bg-black aspect-[4/3]">
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <video src={`${API_BASE}/scenario_media/${cam.file}`} autoPlay muted loop playsInline className="absolute inset-0 w-full h-full object-cover" />
          <span className="absolute top-2 left-2 flex items-center gap-1.5 rounded-chip bg-alert text-on-alert px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide">
            <span className="w-1.5 h-1.5 rounded-full bg-on-alert live-dot" />
            Live
          </span>
          <figcaption className="absolute inset-x-0 bottom-0 px-2.5 pt-6 pb-2 bg-gradient-to-t from-black/80 to-transparent text-white leading-tight">
            <span className="block font-display font-semibold text-[14px] truncate">{cam.place}</span>
            <span className="block text-[11.5px] text-white/75">{cam.kind}</span>
          </figcaption>
        </figure>
      ))}
    </div>
  )
}

export default FeedGrid
