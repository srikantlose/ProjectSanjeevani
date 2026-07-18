import { useEffect, useState } from 'react'
import { fetchMetricsSummary } from '../lib/api'
import { Card, SectionLabel } from '../lib/display'

function labelize(key: string): string {
  return key.replace(/_/g, ' ')
}

function formatScalar(key: string, value: unknown): string {
  if (value === null || value === undefined) return '--'
  if (typeof value === 'number') {
    if (/tpr|far$/i.test(key)) return `${(value * 100).toFixed(1)}%`
    return Number.isInteger(value) ? String(value) : value.toFixed(2)
  }
  return String(value)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

// Renders one level of nested sub-values (e.g. crowd_vs_direct's
// {n, tpr, mean_latency_s} groups) as their own compact rows instead of a raw
// JSON blob. Falls back to JSON.stringify for anything nested deeper than
// that, since the eval summary's real shape (eval/metrics.py::build_summary)
// never goes past two levels -- this isn't guessing at a shape, it's staying
// generic beyond what the real data actually needs.
function SubValueTable({ data }: { data: Record<string, unknown> }) {
  return (
    <table className="w-full text-left">
      <tbody>
        {Object.entries(data).map(([key, value]) => (
          <tr key={key} className="border-t border-outline-variant first:border-t-0 align-top">
            <td className="py-xs pr-md font-body-base text-body-base text-on-surface-variant capitalize whitespace-nowrap">
              {labelize(key)}
            </td>
            <td className="py-xs font-body-bold text-body-bold text-on-surface text-right w-full">
              {isPlainObject(value) ? (
                <div className="flex flex-wrap justify-end gap-x-md gap-y-xs">
                  {Object.entries(value).map(([innerKey, innerValue]) => (
                    <span key={innerKey} className="text-sm">
                      <span className="text-on-surface-variant font-body-base">{labelize(innerKey)}: </span>
                      {isPlainObject(innerValue) ? JSON.stringify(innerValue) : formatScalar(innerKey, innerValue)}
                    </span>
                  ))}
                </div>
              ) : (
                formatScalar(key, value)
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Metrics() {
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null)

  useEffect(() => {
    fetchMetricsSummary()
      .then(setSummary)
      .catch((err) => console.error('fetchMetricsSummary failed', err))
  }, [])

  const noRuns = summary?.status === 'no_runs'

  return (
    <div className="flex flex-col gap-md p-md">
      <h1 className="font-headline-md text-headline-md text-on-background">Evaluation Metrics</h1>

      {!summary && <p className="text-on-surface-variant text-sm">loading...</p>}
      {summary && noRuns && (
        <Card className="flex items-center gap-sm text-on-surface-variant">
          <span className="material-symbols-outlined">info</span>
          No evaluation runs yet -- run <code>eval/run_eval.py</code> to populate this view.
        </Card>
      )}

      {summary && !noRuns && (
        <>
          {(() => {
            const entries = Object.entries(summary)
            const scalarEntries = entries.filter(([, v]) => !isPlainObject(v))
            const objectEntries = entries.filter(([, v]) => isPlainObject(v))

            return (
              <div className="flex flex-col gap-md">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-sm">
                  {scalarEntries.map(([key, value]) => (
                    <Card key={key} className="flex flex-col justify-center">
                      <span className="font-label-caps text-label-caps text-on-surface-variant uppercase mb-xs">
                        {labelize(key)}
                      </span>
                      <span className="font-stat-lg text-stat-lg text-on-surface leading-none">
                        {formatScalar(key, value)}
                      </span>
                    </Card>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
                  {objectEntries.map(([key, value]) => (
                    <Card key={key}>
                      <SectionLabel>{labelize(key)}</SectionLabel>
                      <SubValueTable data={value as Record<string, unknown>} />
                    </Card>
                  ))}
                </div>
              </div>
            )
          })()}
        </>
      )}
    </div>
  )
}

export default Metrics
