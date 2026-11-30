// Sanjeevani mark: the herb leaf, with a heartbeat running along its midrib.
export default function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" className="shrink-0">
      <rect width="32" height="32" rx="9" className="fill-herb" />
      <path d="M8.5 23.5C8.5 14.2 14.6 8.4 24.2 8.2c.2 9.6-5.6 15.4-15.7 15.3Z" className="fill-card" />
      <path
        d="M10.2 21.8l3.3-3.1 1.6 2.1 2.6-5.6 1.7 2.1 2.9-4.4"
        className="stroke-herb"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
