import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { useEffect, useRef, useState } from 'react'
import { fetchHospitals, fetchJunctions, TILE_URL, type HospitalRecord, type JunctionRecord } from '../lib/api'
import { clock } from '../lib/clock'
import { useStore } from '../store'

const CENTER: [number, number] = [77.6, 12.97]
const ZOOM = 12
const TWEEN_DURATION_MS = 1000

// Marker and route colours come from the --map-* tokens in index.css.
// Markers are HTML elements styled in CSS, so they follow light/dark on their
// own; the canvas-drawn layers (route line, tile tint) are re-painted by
// applyMapTheme whenever the mode changes.
function cssVar(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

function applyMapTheme(map: maplibregl.Map) {
  if (!map.getLayer('route-line')) return
  const isDark = document.documentElement.classList.contains('dark')
  map.setPaintProperty('route-line', 'line-color', cssVar('--map-route', '#f08a00'))
  map.setPaintProperty('route-casing', 'line-color', cssVar('--map-casing', '#5a3000'))
  map.setPaintProperty('tint', 'background-color', cssVar('--map-tint', '#eff3ec'))
  map.setPaintProperty('tint', 'background-opacity', Number(cssVar('--map-tint-opacity', '0.1')))
  // Dark mode inverts the OSM raster's lightness (brightness-min > max) and
  // rotates hue back so water stays blue and parks stay green.
  map.setPaintProperty('osm', 'raster-brightness-min', isDark ? 0.92 : 0)
  map.setPaintProperty('osm', 'raster-brightness-max', isDark ? 0.08 : 1)
  map.setPaintProperty('osm', 'raster-hue-rotate', isDark ? 180 : 0)
  map.setPaintProperty('osm', 'raster-saturation', isDark ? -0.55 : -0.25)
  map.setPaintProperty('osm', 'raster-contrast', isDark ? 0.1 : 0)
}

const LEGEND = [
  { label: 'Incident', swatch: 'w-3 h-3 rounded-full bg-alert' },
  { label: 'Ambulance', swatch: 'w-3 h-3 rounded-full bg-saffron' },
  { label: 'Hospital', swatch: 'w-3 h-3 rounded-full bg-herb' },
  { label: 'Signal held green', swatch: 'w-6 h-3 rounded-full bg-herb' },
]

function pinElement(kind: 'incident' | 'ambulance' | 'hospital'): HTMLElement {
  const icon = { incident: 'emergency', ambulance: 'ambulance', hospital: 'local_hospital' }[kind]
  const el = document.createElement('div')
  el.className = `map-pin map-pin--${kind}`
  el.innerHTML = `<span class="icon">${icon}</span>`
  return el
}

function MapView() {
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const ambulanceMarkerRef = useRef<maplibregl.Marker | null>(null)
  const incidentMarkerRef = useRef<maplibregl.Marker | null>(null)
  const hospitalMarkerRef = useRef<maplibregl.Marker | null>(null)
  const corridorMarkersRef = useRef<Record<string, maplibregl.Marker>>({})
  const tweenFrameRef = useRef<number | null>(null)
  const fittedDispatchRef = useRef<string | null>(null)

  const incidents = useStore((s) => s.incidents)
  const ambulances = useStore((s) => s.ambulances)
  const corridor = useStore((s) => s.corridor)
  const [hospitals, setHospitals] = useState<HospitalRecord[]>([])
  const [hospitalsSettled, setHospitalsSettled] = useState(false)
  const [junctions, setJunctions] = useState<JunctionRecord[]>([])

  // Most recent dispatch wins when several incidents have been dispatched.
  const dispatchedIncident = Object.values(incidents)
    .filter((i) => i.dispatch)
    .sort((a, b) => Date.parse(b.detected_at) - Date.parse(a.detected_at))[0]

  useEffect(() => {
    fetchHospitals()
      .then(setHospitals)
      .catch((err) => console.error('fetchHospitals failed', err))
      .finally(() => setHospitalsSettled(true))
    fetchJunctions()
      .then(setJunctions)
      .catch((err) => console.error('fetchJunctions failed', err))
  }, [])

  // Map + route line layer setup (runs once).
  useEffect(() => {
    if (!mapContainerRef.current) return

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: [TILE_URL],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors',
          },
        },
        layers: [
          { id: 'osm', type: 'raster', source: 'osm' },
          { id: 'tint', type: 'background', paint: { 'background-color': '#ffffff', 'background-opacity': 0 } },
        ],
      },
      center: CENTER,
      zoom: ZOOM,
    })
    mapRef.current = map
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right')

    map.on('load', () => {
      map.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
      map.addLayer({
        id: 'route-casing',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-width': 9, 'line-color': '#000000', 'line-opacity': 0.85 },
      })
      map.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-width': 5, 'line-color': '#ff8a00' },
      })
      applyMapTheme(map)
    })

    const observer = new MutationObserver(() => applyMapTheme(map))
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

    return () => {
      observer.disconnect()
      map.remove()
      mapRef.current = null
    }
  }, [])

  // Route line + incident/hospital markers, redrawn whenever the dispatched incident changes.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const route = dispatchedIncident?.dispatch?.route

    const draw = () => {
      const source = map.getSource('route') as maplibregl.GeoJSONSource | undefined
      source?.setData({
        type: 'FeatureCollection',
        features: route
          ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: route } }]
          : [],
      })

      // No dispatch (or the replay demo restarted): clear the last response.
      if (!dispatchedIncident) {
        for (const ref of [incidentMarkerRef, hospitalMarkerRef, ambulanceMarkerRef]) {
          ref.current?.remove()
          ref.current = null
        }
        fittedDispatchRef.current = null
      }

      if (dispatchedIncident) {
        const { lat, lon } = dispatchedIncident.location
        if (!incidentMarkerRef.current) {
          incidentMarkerRef.current = new maplibregl.Marker({ element: pinElement('incident') }).setLngLat([lon, lat]).addTo(map)
        } else {
          incidentMarkerRef.current.setLngLat([lon, lat])
        }
      }

      const hospitalId = dispatchedIncident?.dispatch?.hospital_id
      const hospital = hospitals.find((h) => h.id === hospitalId)
      if (hospital) {
        if (!hospitalMarkerRef.current) {
          hospitalMarkerRef.current = new maplibregl.Marker({ element: pinElement('hospital') })
            .setLngLat([hospital.lon, hospital.lat])
            .addTo(map)
        } else {
          hospitalMarkerRef.current.setLngLat([hospital.lon, hospital.lat])
        }
      }

      // Frame the whole response (ambulance route, scene, hospital) once per
      // dispatch, so a scene outside the default city-centre view is visible
      // without the operator having to pan to find it.
      const dispatchId = dispatchedIncident?.dispatch?.dispatch_id
      // Waits for the hospital list, so a page opened after the dispatch frames
      // the destination too instead of fitting the route alone.
      if (route && route.length > 0 && dispatchId && hospitalsSettled && fittedDispatchRef.current !== dispatchId) {
        const bounds = new maplibregl.LngLatBounds(route[0], route[0])
        for (const coord of route) bounds.extend(coord)
        if (dispatchedIncident) bounds.extend([dispatchedIncident.location.lon, dispatchedIncident.location.lat])
        if (hospital) bounds.extend([hospital.lon, hospital.lat])
        map.fitBounds(bounds, { padding: 90, maxZoom: 15, duration: 800 })
        fittedDispatchRef.current = dispatchId
      }
    }

    // `load` has already fired once the map is up, so waiting on it again would
    // silently drop this draw; the route source existing is the real readiness
    // signal.
    if (map.getSource('route')) draw()
    else map.once('load', draw)
  }, [dispatchedIncident, hospitals, hospitalsSettled])

  // Corridor junction markers, labeled with signal state text; only shown for
  // junctions the store actually has a state for (i.e. relevant to the active
  // or most recent dispatch), not all seeded junctions.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const draw = () => {
      const markers = corridorMarkersRef.current
      const activeIds = Object.keys(corridor)

      for (const id of Object.keys(markers)) {
        if (!activeIds.includes(id)) {
          markers[id].remove()
          delete markers[id]
        }
      }

      for (const id of activeIds) {
        const junction = junctions.find((j) => j.id === id)
        if (!junction) continue
        const state = corridor[id]

        let marker = markers[id]
        if (!marker) {
          const el = document.createElement('div')
          el.className = 'map-junction'
          el.dataset.state = state
          el.textContent = junction.name
          el.title = `${junction.name}: ${state === 'GREEN' ? 'held green' : 'normal cycle'}`
          marker = new maplibregl.Marker({ element: el }).setLngLat([junction.lon, junction.lat]).addTo(map)
          markers[id] = marker
        } else {
          const el = marker.getElement()
          el.dataset.state = state
          el.title = `${junction.name}: ${state === 'GREEN' ? 'held green' : 'normal cycle'}`
        }
      }
    }

    if (map.getSource('route')) draw()
    else map.once('load', draw)
  }, [corridor, junctions])

  // Tween the ambulance marker between position ticks.
  useEffect(() => {
    const map = mapRef.current
    const ambulanceId = dispatchedIncident?.dispatch?.ambulance_id
    const latest = ambulanceId ? ambulances[ambulanceId] : undefined
    if (!map || !latest) return

    if (!ambulanceMarkerRef.current) {
      ambulanceMarkerRef.current = new maplibregl.Marker({ element: pinElement('ambulance') })
        .setLngLat([latest.lon, latest.lat])
        .addTo(map)
      return
    }

    const marker = ambulanceMarkerRef.current
    const start = marker.getLngLat()
    const endLng = latest.lon
    const endLat = latest.lat
    const startTime = performance.now()

    if (tweenFrameRef.current !== null) cancelAnimationFrame(tweenFrameRef.current)

    function step(now: number) {
      const t = Math.min(1, (now - startTime) / (TWEEN_DURATION_MS / clock.speed()))
      marker.setLngLat([start.lng + (endLng - start.lng) * t, start.lat + (endLat - start.lat) * t])
      if (t < 1) tweenFrameRef.current = requestAnimationFrame(step)
    }
    tweenFrameRef.current = requestAnimationFrame(step)
  }, [ambulances, dispatchedIncident])

  return (
    <div className="relative w-full h-full min-h-[24rem] bg-card rounded-card shadow-card overflow-hidden">
      <div ref={mapContainerRef} className="w-full h-full" />
      <ul className="absolute top-4 left-4 m-0 p-0 list-none flex flex-wrap gap-x-4 gap-y-1.5 rounded-tile bg-card/95 px-4 py-2.5 shadow-card text-[13px] text-ink-2 max-w-[calc(100%-2rem)]">
        {LEGEND.map((item) => (
          <li key={item.label} className="flex items-center gap-1.5">
            <span className={item.swatch} />
            {item.label}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default MapView
