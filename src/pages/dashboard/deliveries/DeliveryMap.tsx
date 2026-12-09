import { useEffect, useRef } from 'react'
import * as L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { DeliveryMapOrdersQuery } from '../../../gql/graphql'

type Delivery = DeliveryMapOrdersQuery['orders'][number]

interface DeliveryMapProps {
  deliveries: Delivery[]
  selectedId: string | null
  onSelect: (id: string) => void
  labels: { map: string; order: string; store: string; driver: string; updated: (age: number) => string }
}

const DEFAULT_CENTER: L.LatLngExpression = [28.6353, -106.0889]

/** Leaflet map with OpenStreetMap tiles; popup content is written as text to avoid HTML injection. */
function DeliveryMap({ deliveries, selectedId, onSelect, labels }: DeliveryMapProps) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markerRefs = useRef(new Map<string, L.CircleMarker>())

  useEffect(() => {
    if (!container.current) return
    const map = L.map(container.current, { scrollWheelZoom: false }).setView(DEFAULT_CENTER, 6)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map)
    mapRef.current = map
    const markers = markerRefs.current
    const frame = requestAnimationFrame(() => map.invalidateSize())
    return () => {
      cancelAnimationFrame(frame)
      markers.clear()
      mapRef.current = null
      map.remove()
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    markerRefs.current.forEach(marker => marker.remove())
    markerRefs.current.clear()
    const located = deliveries.filter(item => item.driverLocation)
    const bounds: L.LatLngExpression[] = []
    located.forEach(delivery => {
      const location = delivery.driverLocation!
      const point: L.LatLngExpression = [location.lat, location.lng]
      bounds.push(point)
      const marker = L.circleMarker(point, {
        radius: delivery.id === selectedId ? 10 : 8,
        color: '#fff',
        weight: 3,
        fillColor: location.ageSeconds > 120 ? '#9a6b16' : '#f15a24',
        fillOpacity: 1,
      }).addTo(map)
      const popup = document.createElement('div')
      const title = document.createElement('strong')
      title.textContent = `${labels.order} ${delivery.number}`
      const store = document.createElement('div')
      store.textContent = `${labels.store}: ${delivery.store.name}`
      const driver = document.createElement('div')
      driver.textContent = `${labels.driver}: ${delivery.driver?.name ?? '—'}`
      const updated = document.createElement('div')
      updated.textContent = labels.updated(location.ageSeconds)
      popup.append(title, store, driver, updated)
      marker.bindPopup(popup)
      marker.on('click', () => onSelect(delivery.id))
      markerRefs.current.set(delivery.id, marker)
    })
    if (bounds.length > 1) map.fitBounds(L.latLngBounds(bounds), { padding: [32, 32], maxZoom: 15 })
    else if (bounds.length === 1) map.setView(bounds[0], 14)
  }, [deliveries, labels, onSelect, selectedId])

  useEffect(() => {
    const selected = selectedId ? markerRefs.current.get(selectedId) : null
    if (selected) selected.openPopup()
  }, [selectedId, deliveries])

  return <div ref={container} role="region" aria-label={labels.map} className="isolate h-[22rem] w-full rounded-2xl bg-canvas-softer sm:h-[30rem]" />
}

export default DeliveryMap
