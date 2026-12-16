import { useState } from 'react'
import { API_BASE, verifyIncident } from '../lib/api'
import { DemoNotice } from '../lib/demo'
import { Card, CardTitle, Icon } from '../lib/display'
import type { Incident } from '../types/events'

export function EvidenceVideo({ incident }: { incident: Incident }) {
  const { clip_url, snapshot_url } = incident.evidence
  if (clip_url) {
    return (
      // eslint-disable-next-line jsx-a11y/media-has-caption
      <video
        controls
        autoPlay
        muted
        loop
        src={`${API_BASE}${clip_url}`}
        className="w-full max-h-[44vh] object-contain bg-black rounded-tile"
      />
    )
  }
  if (snapshot_url) {
    return <img src={`${API_BASE}${snapshot_url}`} alt={`Camera still from ${incident.location.label}`} className="w-full max-h-[44vh] object-contain bg-black rounded-tile" />
  }
  return (
    <div className="rounded-tile bg-sunken text-ink-3 px-4 py-10 text-center text-[14px]">No clip was saved for this incident.</div>
  )
}

function VerifyModal({ incident }: { incident: Incident }) {
  const [busy, setBusy] = useState<'confirm' | 'reject' | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleDecision = async (decision: 'confirm' | 'reject') => {
    setBusy(decision)
    setError(null)
    try {
      await verifyIncident(incident.id, decision)
    } catch (err) {
      if (err instanceof DemoNotice) {
        setError(err.message)
      } else {
        console.error('verifyIncident failed', err)
        setError("That didn't go through. Check the connection and try again.")
      }
    } finally {
      setBusy(null)
    }
  }

  return (
    // `static` overrides the UA stylesheet's `position: absolute` for an open
    // non-modal <dialog>, which otherwise floats this panel over the whole
    // page and pushes Confirm below the fold on laptop-height screens.
    <dialog open aria-labelledby="verify-question" className="static w-full max-w-none m-0 p-0 bg-transparent border-0 text-inherit">
      <Card className="flex flex-col gap-4">
        <CardTitle icon="play_circle">What the camera saw</CardTitle>
        <EvidenceVideo incident={incident} />

        <div className="flex flex-col gap-1 pt-1">
          <h3 id="verify-question" className="font-display font-semibold text-[21px] leading-tight text-ink m-0">
            Is this a real emergency?
          </h3>
          <p className="m-0 text-ink-2 text-[14.5px]">
            Confirming sends the nearest free ambulance and holds the signals on its route green.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => handleDecision('confirm')}
            className="flex-[3] h-14 rounded-tile bg-alert text-on-alert font-display font-semibold text-[18px] flex items-center justify-center gap-2 shadow-card hover:shadow-lift hover:brightness-105 active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-wait focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-alert"
          >
            <Icon name={busy === 'confirm' ? 'progress_activity' : 'ambulance'} className={`text-[24px] ${busy === 'confirm' ? 'animate-spin' : ''}`} />
            Yes, send an ambulance
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => handleDecision('reject')}
            className="flex-[2] h-14 rounded-tile bg-sunken dark:bg-line text-ink font-semibold text-[16px] flex items-center justify-center gap-2 hover:bg-line dark:hover:bg-ink-3/40 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-herb"
          >
            <Icon name="close" className="text-[20px]" />
            No, false alarm
          </button>
        </div>

        {error && (
          <p role="alert" className="m-0 flex items-center gap-2 rounded-tile bg-alert-soft text-alert-ink px-3 py-2 text-[14px]">
            <Icon name="error" className="text-[18px]" />
            {error}
          </p>
        )}
      </Card>
    </dialog>
  )
}

export default VerifyModal
