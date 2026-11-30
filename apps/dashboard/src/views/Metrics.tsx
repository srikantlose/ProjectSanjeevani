import { useEffect, useState } from 'react'
import { fetchMetricsSummary } from '../lib/api'
import { Card, CardTitle, humanDuration, Icon, StatCard } from '../lib/display'

// Field names follow eval/metrics.py::build_summary. Known fields get a plain
// label and explanation; anything else the summary grows later still renders
// through the generic fallbacks at the bottom.

type Summary = Record<string, unknown>

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function labelize(key: string): string {
  const s = key.replace(/_/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function pct(value: unknown): string {
  return typeof value === 'number' ? `${(value * 100).toFixed(0)}%` : '--'
}

function seconds(value: unknown): string {
  return typeof value === 'number' ? `${value.toFixed(1)} s` : '--'
}

function formatScalar(key: string, value: unknown): string {
  if (value === null || value === undefined) return '--'
  if (typeof value === 'number') {
    if (/tpr|far$/i.test(key)) return pct(value)
    if (/_s$/.test(key)) return seconds(value)
    return Number.isInteger(value) ? String(value) : value.toFixed(2)
  }
  return String(value)
}

const SCENARIO_LABELS: Record<string, string> = {
  city_crowd_only: 'City junction, crowd only',
  highway_stationary: 'Highway, stalled vehicle',
}

function scenarioLabel(key: string): string {
  return SCENARIO_LABELS[key] ?? labelize(key)
}

const KNOWN = new Set(['tpr', 'far', 'crash_to_dispatch_s', 'occlusion_robustness', 'mean_latency_by_scenario_type', 'crowd_vs_direct'])

function LatencyBars({ data }: { data: Record<string, unknown> }) {
  const rows = Object.entries(data).filter((e): e is [string, number] => typeof e[1] === 'number')
  const max = Math.max(1, ...rows.map(([, v]) => v))
  return (
    <Card>
      <CardTitle icon="timer">Time to first alert</CardTitle>
      <p className="m-0 -mt-2 mb-4 text-[13.5px] text-ink-3">Mean seconds from the labelled moment of the incident to the engine's first alert.</p>
      <ul className="flex flex-col gap-4 m-0 p-0 list-none">
        {rows.map(([key, value]) => (
          <li key={key} className="group" title={`${scenarioLabel(key)}: ${value.toFixed(1)} s`}>
            <div className="flex items-baseline justify-between gap-3 mb-1.5">
              <span className="text-[14.5px] text-ink">{scenarioLabel(key)}</span>
              <span className="text-[14.5px] font-semibold text-ink tabular">{seconds(value)}</span>
            </div>
            <div className="h-3 rounded-full bg-herb-soft overflow-hidden">
              <div className="h-full rounded-full bg-herb group-hover:brightness-110" style={{ width: `${(value / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  )
}

const SPLIT_LABELS: Record<string, { label: string; icon: string }> = {
  crowd_assisted: { label: 'Crowd signal helped', icon: 'groups' },
  direct_only: { label: 'Direct signals only', icon: 'car_crash' },
}

function CrowdSplit({ data }: { data: Record<string, unknown> }) {
  const groups = Object.entries(data).filter((e): e is [string, Record<string, unknown>] => isPlainObject(e[1]))
  return (
    <Card>
      <CardTitle icon="groups">Does the crowd signal help?</CardTitle>
      <p className="m-0 -mt-2 mb-4 text-[13.5px] text-ink-3">Real-incident clips, split by whether people gathering carried the detection.</p>
      <table className="w-full text-left border-separate border-spacing-0">
        <thead>
          <tr className="text-[12.5px] text-ink-3">
            <th className="font-medium pb-2" />
            <th className="font-medium pb-2 text-right">Clips</th>
            <th className="font-medium pb-2 text-right">Caught</th>
            <th className="font-medium pb-2 text-right">Mean time</th>
          </tr>
        </thead>
        <tbody>
          {groups.map(([key, g]) => {
            const meta = SPLIT_LABELS[key] ?? { label: labelize(key), icon: 'sensors' }
            return (
              <tr key={key} className="text-[14.5px]">
                <td className="py-2.5 border-t border-line">
                  <span className="flex items-center gap-2 text-ink">
                    <Icon name={meta.icon} className="text-[18px] text-herb" />
                    {meta.label}
                  </span>
                </td>
                <td className="py-2.5 border-t border-line text-right tabular text-ink-2">{formatScalar('n', g.n)}</td>
                <td className="py-2.5 border-t border-line text-right tabular font-semibold text-ink">{pct(g.tpr)}</td>
                <td className="py-2.5 border-t border-line text-right tabular text-ink-2">{seconds(g.mean_latency_s)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Card>
  )
}

function GenericGroup({ name, data }: { name: string; data: Record<string, unknown> }) {
  return (
    <Card>
      <CardTitle icon="data_table">{labelize(name)}</CardTitle>
      <table className="w-full text-left">
        <tbody>
          {Object.entries(data).map(([key, value]) => (
            <tr key={key} className="align-top">
              <td className="py-2 pr-4 border-t border-line text-ink-2 whitespace-nowrap">{labelize(key)}</td>
              <td className="py-2 border-t border-line text-right font-semibold text-ink w-full">
                {isPlainObject(value)
                  ? Object.entries(value)
                      .map(([k, v]) => `${labelize(k)}: ${isPlainObject(v) ? JSON.stringify(v) : formatScalar(k, v)}`)
                      .join(' · ')
                  : formatScalar(key, value)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

function Metrics() {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    fetchMetricsSummary()
      .then(setSummary)
      .catch((err) => {
        console.error('fetchMetricsSummary failed', err)
        setFailed(true)
      })
  }, [])

  const noRuns = summary?.status === 'no_runs'
  const extra = summary ? Object.entries(summary).filter(([k]) => !KNOWN.has(k) && k !== 'status') : []

  return (
    <div className="flex flex-col gap-5 p-5 max-w-6xl">
      <header className="px-1">
        <h1 className="font-display font-bold text-[30px] leading-tight text-ink m-0">How well it works</h1>
        <p className="m-0 mt-1 text-ink-2 max-w-2xl">Results from the latest run of the evaluation set: labelled incident and clean clips replayed through the detection engine.</p>
      </header>

      {!summary && !failed && <p className="m-0 px-1 text-ink-3">Loading the latest run…</p>}
      {failed && (
        <Card className="flex items-center gap-3 text-ink-2">
          <Icon name="cloud_off" className="text-[22px] text-alert" />
          Couldn't reach the API for evaluation results.
        </Card>
      )}
      {summary && noRuns && (
        <Card className="flex items-center gap-3 text-ink-2">
          <Icon name="info" className="text-[22px] text-herb" />
          <span>
            No evaluation runs yet. Run <code className="rounded-md bg-sunken px-1.5 py-0.5 text-[13.5px]">eval/run_eval.py</code> to fill this page.
          </span>
        </Card>
      )}

      {summary && !noRuns && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
            {'tpr' in summary && (
              <StatCard icon="verified" label="Real incidents caught" value={pct(summary.tpr)} hint="Share of incident clips that raised an alert" />
            )}
            {'far' in summary && <StatCard icon="notifications_off" label="False alarms" value={pct(summary.far)} hint="Share of clean clips that raised one" />}
            {'crash_to_dispatch_s' in summary && (
              <StatCard
                icon="hourglass_top"
                label="Flagged to dispatched"
                value={
                  typeof summary.crash_to_dispatch_s === 'number' ? (
                    humanDuration(summary.crash_to_dispatch_s)
                  ) : (
                    <span className="text-[22px] font-medium text-ink-3">Not timed yet</span>
                  )
                }
                hint={typeof summary.crash_to_dispatch_s === 'number' ? 'From a timed live rehearsal' : 'Filled in after a timed live rehearsal'}
              />
            )}
            {'occlusion_robustness' in summary && (
              <StatCard
                icon="visibility_off"
                label="Saved by the crowd"
                value={formatScalar('occlusion_robustness', summary.occlusion_robustness)}
                unit="clips"
                hint="Occluded crashes only the crowd signal caught"
              />
            )}
            {extra
              .filter(([, v]) => !isPlainObject(v))
              .map(([k, v]) => (
                <StatCard key={k} label={labelize(k)} value={formatScalar(k, v)} />
              ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            {isPlainObject(summary.mean_latency_by_scenario_type) && <LatencyBars data={summary.mean_latency_by_scenario_type} />}
            {isPlainObject(summary.crowd_vs_direct) && <CrowdSplit data={summary.crowd_vs_direct} />}
            {extra
              .filter(([, v]) => isPlainObject(v))
              .map(([k, v]) => (
                <GenericGroup key={k} name={k} data={v as Record<string, unknown>} />
              ))}
          </div>
        </>
      )}
    </div>
  )
}

export default Metrics
