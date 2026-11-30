import { minutesSeconds } from '../lib/display'

const GOLDEN_HOUR_S = 60 * 60

interface Props {
  elapsedSeconds: number
  size?: number
  caption?: string
}

// A clock face for the golden hour: the gold arc is how much of the first 60
// minutes has been spent, and notches split the ring into quarter hours.
export default function GoldenHourDial({ elapsedSeconds, size = 112, caption = 'of 60 min' }: Props) {
  const stroke = Math.max(6, Math.round(size / 11))
  const r = (size - stroke) / 2 - 2
  const c = size / 2
  const circumference = 2 * Math.PI * r
  const fraction = Math.min(1, Math.max(0, elapsedSeconds / GOLDEN_HOUR_S))
  // Keep a visible sliver even for a few seconds, so the arc reads as "started".
  const shown = fraction === 0 ? 0 : Math.max(fraction, 0.012)
  const angle = shown * 2 * Math.PI - Math.PI / 2
  const big = size >= 96

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={c} cy={c} r={r} fill="none" className="stroke-gold-soft" strokeWidth={stroke} />
        {shown > 0 && (
          <circle
            cx={c}
            cy={c}
            r={r}
            fill="none"
            className="stroke-gold"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${shown * circumference} ${circumference}`}
            transform={`rotate(-90 ${c} ${c})`}
          />
        )}
        {[1, 2, 3].map((q) => {
          const a = (q * Math.PI) / 2 - Math.PI / 2
          return (
            <line
              key={q}
              x1={c + Math.cos(a) * (r - stroke / 2 - 1)}
              y1={c + Math.sin(a) * (r - stroke / 2 - 1)}
              x2={c + Math.cos(a) * (r + stroke / 2 + 1)}
              y2={c + Math.sin(a) * (r + stroke / 2 + 1)}
              className="stroke-card"
              strokeWidth={big ? 3 : 2}
            />
          )
        })}
        {shown > 0 && (
          <circle cx={c + Math.cos(angle) * r} cy={c + Math.sin(angle) * r} r={stroke / 2 + 1.5} className="fill-gold stroke-card" strokeWidth={2} />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className={`font-semibold text-ink tabular ${big ? 'text-[26px]' : 'text-[16px]'}`}>{minutesSeconds(elapsedSeconds)}</span>
        {big && <span className="text-[12px] text-ink-3 mt-1">{caption}</span>}
      </div>
    </div>
  )
}
