import { useEffect, useRef, useState } from 'react';
import type { Map as LibreMap, GeoJSONSource, Marker } from 'maplibre-gl';
import type { Itinerary, Place } from '../src/domain/types';
import { decodePolyline } from '../src/domain/polyline';
import { PLACES, MODE_COLORS } from './data';
import 'maplibre-gl/dist/maplibre-gl.css';

type LineFeature = { type: 'Feature'; properties: { color: string }; geometry: { type: 'LineString'; coordinates: number[][] } };

export default function TransitMap({ from, to, itinerary, sample }: { from?: Place; to?: Place; itinerary?: Itinerary; sample: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LibreMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let disposed = false;
    import('maplibre-gl').then(lib => {
      if (disposed || !container.current) return;
      try {
        const instance = new lib.Map({ container: container.current, style: 'https://tiles.openfreemap.org/styles/positron', center: [25.1, 61.2], zoom: 6.3, attributionControl: false, maxZoom: 18 });
        map.current = instance;
        instance.addControl(new lib.NavigationControl({ showCompass: false }), 'bottom-right');
        instance.addControl(new lib.AttributionControl({ compact: true }), 'bottom-right');
        instance.on('error', () => { if (!disposed) setFailed(true); });
        instance.on('load', () => { if (!disposed) { setReady(true); setFailed(false); } });
      } catch { setFailed(true); }
    }).catch(() => setFailed(true));
    return () => { disposed = true; map.current?.remove(); map.current = null; };
  }, []);
  useEffect(() => {
    const instance = map.current;
    if (!ready || !instance) return;
    let disposed = false;
    import('maplibre-gl').then(lib => {
      if (disposed) return;
      markers.current.forEach(m => m.remove()); markers.current = [];
      const points = from && to ? [from, to] : PLACES.filter((_, i) => [0, 2, 3, 5, 6, 7, 8, 9].includes(i));
      points.forEach((p, i) => {
        const el = document.createElement('div'); el.className = 'city-pin';
        const dot = document.createElement('span'); dot.className = 'city-dot';
        const label = document.createElement('span'); label.textContent = p.name;
        if (from && to) { dot.textContent = i === 0 ? 'A' : 'B'; el.classList.add('endpoint'); }
        el.append(dot, label);
        markers.current.push(new lib.Marker({ element: el, anchor: 'left' }).setLngLat([p.lon, p.lat]).addTo(instance));
      });
      const features: LineFeature[] = itinerary && !sample
        ? itinerary.legs.filter(l => l.geometry).map(l => ({ type: 'Feature', properties: { color: MODE_COLORS[l.mode] || '#196b51' }, geometry: { type: 'LineString', coordinates: decodePolyline(l.geometry!).map(p => [p[0], p[1]]) } }))
        : from && to ? [{ type: 'Feature', properties: { color: '#196b51' }, geometry: { type: 'LineString', coordinates: [[from.lon, from.lat], [to.lon, to.lat]] } }] : [];
      const data = { type: 'FeatureCollection' as const, features };
      const source = instance.getSource('journey') as GeoJSONSource | undefined;
      if (source) source.setData(data);
      else { instance.addSource('journey', { type: 'geojson', data }); instance.addLayer({ id: 'journey-line', type: 'line', source: 'journey', paint: { 'line-color': ['get', 'color'], 'line-width': 4, 'line-opacity': 0.8, 'line-dasharray': [2, 1.5] } }); }
      if (from && to) instance.fitBounds([[Math.min(from.lon, to.lon), Math.min(from.lat, to.lat)], [Math.max(from.lon, to.lon), Math.max(from.lat, to.lat)]], { padding: { top: 150, bottom: 150, left: 80, right: 180 }, maxZoom: 11, duration: 1000 });
      else instance.flyTo({ center: [25.1, 61.2], zoom: 6.3 });
    });
    return () => { disposed = true; };
  }, [ready, from, to, itinerary, sample]);
  return <section className="map-panel" aria-label="Journey map">
    <div className="map-fallback" aria-hidden="true"><svg viewBox="0 0 700 1000" preserveAspectRatio="xMidYMid slice"><path className="sea" d="M0 0H700V1000H0Z"/><path className="land" d="M300-40L670 0L720 550L580 840L470 940L260 1000L150 930L220 820L205 690L270 555L210 460L250 360L220 270Z"/><path className="lake" d="M420 500l80-30 20 90-60 70-35-70zM520 710l-50 30-10 80 50-10 20-60z"/><path className="road" d="M265 925Q290 750 340 680T400 380M265 925L180 850M340 680L500 710"/><g className="schematic-city"><circle cx="265" cy="925" r="7"/><text x="282" y="934">Helsinki</text><circle cx="180" cy="850" r="7"/><text x="95" y="835">Turku</text><circle cx="340" cy="680" r="7"/><text x="355" y="685">Tampere</text><circle cx="400" cy="380" r="7"/><text x="420" y="385">Oulu</text></g></svg></div>
    <div ref={container} className="map-canvas" />
    <div className="map-heading"><span className="eyebrow">A country of connections</span><h2>Find your<br/><em>somewhere.</em></h2></div>
    <div className="map-key"><span><i className="dot green"/>Trains</span><span><i className="dot blue"/>Buses</span><span><i className="dot purple"/>Ferries</span></div>
    <div className="map-note">{failed ? 'Map unavailable · journey search still works' : from && to && sample ? 'Schematic connection · sample route' : 'Explore Finland'}<span>OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors</span></div>
  </section>;
}
