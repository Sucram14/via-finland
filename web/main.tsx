import { createRoot } from 'react-dom/client';
import { lazy, Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { Departure, DeparturesResult, Itinerary, Locale, Mode, Place, PlanResult } from '../src/domain/types';
import { formatClock as domainClock, toHelsinkiLocal } from '../src/domain/time';
import { summariseFares, formatMoney, ticketAdvice } from '../src/domain/fares';
import { toICS } from '../src/domain/ics';
import { en, fi, sv } from './i18n';
import { MODE_COLORS, MODE_NAMES, PLACES, readStore, request, sampleDepartures, samplePlan, writeStore, type When } from './data';
import './style.css';

const TransitMap = lazy(() => import('./Map'));
function formatClock(at: Date | number | string, _locale?: Locale) { return domainClock(at); }
type View = 'plan' | 'departures' | 'trips' | 'saved' | 'about';
type SavedJourney = { id: string; from: Place; to: Place; itinerary: Itinerary; sample: boolean };
const PREFS = { fewerChanges: false, lessWalking: false, wheelchair: false, modes: [] as ('BUS' | 'RAIL' | 'TRAM' | 'SUBWAY' | 'FERRY')[], bike: 'none' as const, walkSpeed: 'normal' as const };
const MODES = ['RAIL', 'BUS', 'TRAM', 'SUBWAY', 'FERRY'] as const;
const ICONS: Record<string, ReactNode> = {
  arrow: <><path d="M4 12h16m-6-6 6 6-6 6"/></>, swap: <><path d="M7 3v18m-4-4 4 4 4-4M17 21V3m-4 4 4-4 4 4"/></>,
  plan: <><circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M9 6h6a4 4 0 0 1 0 8H9a3 3 0 0 0 0 6h6"/></>,
  departures: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  trips: <><rect x="4" y="6" width="16" height="15" rx="3"/><path d="M9 6V3h6v3M4 11h16M9 11v4h6v-4"/></>,
  saved: <><path d="M6 3h12v18l-6-4-6 4z"/></>, settings: <><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="16" cy="17" r="3"/></>,
  RAIL: <><rect x="5" y="3" width="14" height="15" rx="4"/><path d="M5 10h14M8 21l2-3m6 3-2-3M9 14h.1M15 14h.1"/></>,
  BUS: <><rect x="4" y="4" width="16" height="14" rx="3"/><path d="M4 11h16M7 18v3m10-3v3M8 15h.1M16 15h.1"/></>,
  TRAM: <><path d="M9 2h6m-3 0v3M8 22l2-3m6 3-2-3"/><rect x="5" y="5" width="14" height="14" rx="3"/><path d="M5 12h14M9 16h.1M15 16h.1"/></>,
  SUBWAY: <><circle cx="12" cy="12" r="10"/><path d="M6 16V8l6 6 6-6v8"/></>,
  FERRY: <><path d="M4 14l8-4 8 4-3 6H7zM8 12V6h8v6M12 6V3M3 22q3-3 6 0 3-3 6 0 3-3 6 0"/></>,
  WALK: <><circle cx="13" cy="4" r="2"/><path d="M9 22l3-7 4 7M7 13l4-5 3 1 4 5m-6-5v6"/></>,
  pin: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0z"/><circle cx="12" cy="10" r="2"/></>,
  close: <><path d="m6 6 12 12M6 18 18 6"/></>, check: <><path d="m5 12 4 4L19 6"/></>,
  plus: <><path d="M12 5v14M5 12h14"/></>, external: <><path d="M14 3h7v7m0-7L10 14M10 3H4v17h17v-6"/></>,
  globe: <><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></>,
};
function Icon({ name, size = 20 }: { name: string; size?: number }) { return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name] || ICONS.pin}</svg>; }
function ModeBadge({ mode, line }: { mode: Mode; line?: string }) { return <span className="mode-badge" style={{ background: MODE_COLORS[mode] || '#53654b' }}><Icon name={mode} size={16}/>{line || MODE_NAMES[mode]}</span>; }
function Dialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} onClose={close} aria-label={title}><div className="dialog-head"><h2>{title}</h2><button className="icon-button" onClick={close} aria-label="Close"><Icon name="close"/></button></div>{children}</dialog>;
}

function PlaceField({ label, value, onChange, backend, locale, id }: { label: string; value: Place | null; onChange: (p: Place | null) => void; backend: string; locale: Locale; id: string }) {
  const [text, setText] = useState(value?.name || '');
  const [remote, setRemote] = useState<{ text: string; places: Place[]; error?: string } | null>(null);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const typing = useRef(false);
  useEffect(() => { if (typing.current) { typing.current = false; return; } setText(value?.name || ''); }, [value]);
  const matches = remote?.text === text ? remote.places : PLACES.filter(p => (p.name + p.area).toLowerCase().includes(text.toLowerCase())).slice(0, 7);
  const failure = remote?.text === text ? remote.error : undefined;
  useEffect(() => {
    if (!backend || text.length < 3 || text === value?.name) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      request<{ places: Place[] }>(backend, `geocode?q=${encodeURIComponent(text)}&lang=${locale}`, { signal: controller.signal }).then(r => { if (!controller.signal.aborted) setRemote({ text, places: r.places }); }).catch(e => { if (!controller.signal.aborted) setRemote({ text, places: [], error: e instanceof Error ? e.message : 'Place search unavailable.' }); });
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [text, backend, locale, value]);
  function choose(p: Place) { setText(p.name); onChange(p); setFocused(false); inputRef.current?.focus(); }
  return <div className="place-field"><span className={'field-dot ' + (id.includes('to') ? 'destination-dot' : '')}/><div><label htmlFor={id}>{label}</label><input ref={inputRef} id={id} role="combobox" autoComplete="off" placeholder={label === 'From' ? 'Where are you starting?' : 'Station, address or city'} value={text} aria-expanded={focused} aria-controls={id + '-list'} aria-autocomplete="list" aria-activedescendant={focused && active >= 0 ? id + '-option-' + active : undefined} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onChange={e => { typing.current = value !== null; setText(e.target.value); onChange(null); setFocused(true); }} onKeyDown={e => {
    if (e.key === 'Escape') setFocused(false);
    if (e.key === 'ArrowDown') { e.preventDefault(); setFocused(true); setActive(a => Math.min(a + 1, matches.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
    if (e.key === 'Enter' && focused && matches.length) { e.preventDefault(); choose(matches[active < 0 ? 0 : active]!); }
  }}/></div>{focused && <div className="suggestions" role="listbox" id={id + '-list'} aria-label={label}>{matches.map((p, i) => <button key={p.label} id={id + '-option-' + i} type="button" role="option" aria-selected={i === active} onMouseDown={e => e.preventDefault()} onClick={() => choose(p)}><Icon name={p.kind === 'airport' ? 'globe' : 'pin'}/><span><strong>{p.name}</strong><small>{p.area || p.label}</small></span></button>)}{failure && <p role="alert">{failure}</p>}{!matches.length && !failure && <p>No matching places. {backend ? 'Try another spelling.' : 'The preview supports selected Finnish stations.'}</p>}</div>}</div>;
}

function App() {
  const initialQuery = new URLSearchParams(location.hash.split('?')[1] || '');
  const initialView = location.hash.slice(1).split('?')[0];
  const [view, setView] = useState<View>(['departures', 'trips', 'saved', 'about'].includes(initialView || '') ? initialView as View : 'plan');
  const [locale, setLocale] = useState<Locale>(readStore('locale', 'en'));
  const t = locale === 'fi' ? fi : locale === 'sv' ? sv : en;
  const [backend, setBackend] = useState<string>(readStore('backend', ''));
  const [settings, setSettings] = useState(false);
  const [backendDraft, setBackendDraft] = useState(backend);
  const [from, setFrom] = useState<Place | null>(PLACES.find(p => p.name === initialQuery.get('from')) || PLACES[0]!);
  const [to, setTo] = useState<Place | null>(PLACES.find(p => p.name === initialQuery.get('to')) || null);
  const [whenType, setWhenType] = useState<When['type']>('now');
  const [whenAt, setWhenAt] = useState(toHelsinkiLocal(new Date().toISOString()));
  const [options, setOptions] = useState(false);
  const [prefs, setPrefs] = useState(PREFS);
  const [result, setResult] = useState<PlanResult | null>(null);
  const [query, setQuery] = useState<{ from: Place; to: Place; sample: boolean } | null>(null);
  const [selected, setSelected] = useState<Itinerary | undefined>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [saved, setSaved] = useState<SavedJourney[]>(readStore('saved', []));
  const [tripStops, setTripStops] = useState<Place[]>(readStore('trip', [PLACES[0]!, PLACES[2]!, PLACES[3]!]));
  const [station, setStation] = useState<Place | null>(PLACES[0]!);
  const [departures, setDepartures] = useState<Departure[] | null>(null);
  const [alerts, setAlerts] = useState<DeparturesResult['alerts']>([]);
  const [departureSource, setDepartureSource] = useState('');
  const [online, setOnline] = useState(navigator.onLine);
  const searchController = useRef<AbortController | null>(null);
  const departureController = useRef<AbortController | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [showMobileMap, setShowMobileMap] = useState(false);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []);
  useEffect(() => { const on = () => setOnline(navigator.onLine); window.addEventListener('online', on); window.addEventListener('offline', on); return () => { window.removeEventListener('online', on); window.removeEventListener('offline', on); }; }, []);
  useEffect(() => { document.documentElement.lang = locale; writeStore('locale', locale); }, [locale]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 5000); return () => clearTimeout(timer); }, [toast]);
  useEffect(() => {
    const onHash = () => { const v = location.hash.slice(1).split('?')[0]; if (['plan', 'departures', 'trips', 'saved', 'about'].includes(v || '')) setView(v as View); };
    window.addEventListener('hashchange', onHash); return () => window.removeEventListener('hashchange', onHash);
  }, []);
  function navigate(v: View) { setView(v); setError(''); location.hash = v; }
  function notifyStorage(key: string, value: unknown) { if (!writeStore(key, value)) setToast('Device storage is unavailable. Changes last for this session only.'); }
  async function search(a = from, b = to) {
    if (!a || !b) { setError('Choose both a starting place and a destination from the suggestions.'); return; }
    if (a.lat === b.lat && a.lon === b.lon) { setError('Choose two different places.'); return; }
    if (whenType !== 'now' && !whenAt) { setError('Choose a date and time.'); return; }
    searchController.current?.abort();
    const controller = new AbortController(); searchController.current = controller;
    setFrom(a); setTo(b); setView('plan'); setBusy(true); setError(''); setSelected(undefined); setResult(null);
    const currentQuery = { from: a, to: b, sample: !backend }; setQuery(currentQuery);
    location.hash = 'plan?' + new URLSearchParams({ from: a.name, to: b.name }).toString();
    const when: When = whenType === 'now' ? { type: 'now' } : { type: whenType, at: whenAt };
    try {
      const r = backend ? await request<PlanResult>(backend, 'plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ from: a, to: b, when, prefs, lang: locale }), signal: controller.signal }) : samplePlan(a, b, when, prefs.modes, prefs.wheelchair);
      if (!controller.signal.aborted) setResult(r);
    } catch (e) { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Journey search failed. Try again.'); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }
  async function showDepartures(e: FormEvent) {
    e.preventDefault(); if (!station) { setError('Choose a station from the suggestions.'); return; }
    departureController.current?.abort(); const controller = new AbortController(); departureController.current = controller;
    setError(''); setBusy(true); setDepartures(null); setAlerts([]);
    try {
      if (!backend) { setDepartures(sampleDepartures(station)); setDepartureSource('Illustrative sample · not a timetable'); }
      else { const r = await request<DeparturesResult>(backend, `departures?lat=${station.lat}&lon=${station.lon}&lang=${locale}`, { signal: controller.signal }); if (!controller.signal.aborted) { setDepartures(r.departures); setAlerts(r.alerts); setDepartureSource(`${r.source} · ${formatClock(r.fetchedAt, locale)}`); } }
    } catch (e) { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Departures unavailable.'); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }
  function saveJourney(it: Itinerary) {
    if (!query) return;
    const id = `${query.from.name}|${query.to.name}|${it.start}`;
    if (saved.some(s => s.id === id)) { setToast('This journey is already saved.'); return; }
    const next = [{ id, from: query.from, to: query.to, itinerary: it, sample: query.sample }, ...saved].slice(0, 50);
    setSaved(next); notifyStorage('saved', next); setToast('Journey saved on this device.');
  }
  function updateTrip(next: Place[]) { setTripStops(next); notifyStorage('trip', next); }
  async function share() {
    if (!query) return;
    const url = new URL(location.href); url.hash = 'plan?' + new URLSearchParams({ from: query.from.name, to: query.to.name });
    try { await navigator.clipboard.writeText(url.href); setToast('Journey link copied. Open it and choose Find my way for fresh results.'); }
    catch { setToast('Copy the address from your browser to share this search.'); }
  }
  function calendar(it: Itinerary, sample: boolean) {
    const blob = new Blob([toICS([{ uid: it.key, start: it.start, end: it.end, title: `${sample ? '[SAMPLE — not valid for travel] ' : ''}${it.legs[0]?.from.name} → ${it.legs.at(-1)?.to.name}`, description: sample ? 'Illustrative VIA preview journey. Not a real service or timetable.' : 'Check operator information before travelling.' }])], { type: 'text/calendar;charset=utf-8' });
    const href = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = href; a.download = 'via-journey.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(href), 1000);
  }
  function connectBackend(e: FormEvent) {
    e.preventDefault();
    const draft = backendDraft.trim().replace(/\/$/, '');
    try {
      if (draft) { const url = new URL(draft); if (url.username || url.password || url.search || url.hash || (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))) throw new Error(); }
      setBackend(draft); notifyStorage('backend', draft); searchController.current?.abort(); departureController.current?.abort(); setBusy(false); setResult(null); setQuery(null); setSelected(undefined); setDepartures(null); setSettings(false); setToast(draft ? 'Backend configured. Search to verify the connection.' : 'Preview mode enabled.');
    } catch { setToast('Enter an HTTPS backend URL, or http://localhost for development. Do not enter an API key.'); }
  }
  function routeCard(it: Itinerary, index: number, stored?: SavedJourney) {
    const fare = summariseFares(it);
    return <article className="route-card" key={it.key}>
      <button className="route-open" onClick={() => { if (stored) { setQuery({ from: stored.from, to: stored.to, sample: stored.sample }); setFrom(stored.from); setTo(stored.to); navigate('plan'); } setSelected(it); }} aria-label={`${t.details}: ${formatClock(it.start, locale)} – ${formatClock(it.end, locale)}`}>
        <div className="route-top"><span className={'route-label ' + (index === 0 ? 'best' : '')}>{index === 0 ? (stored ? 'Saved connection' : locale === 'fi' ? 'Lyhin matka-aika' : locale === 'sv' ? 'Kortast restid' : 'Shortest journey') : t.direct}</span><span className="duration">{Math.floor(it.duration / 3600) > 0 ? `${Math.floor(it.duration / 3600)} h ` : ''}{Math.round(it.duration % 3600 / 60)} min</span></div>
        <div className="route-times">{formatClock(it.start, locale)}<span className="time-line"/><span>{formatClock(it.end, locale)}</span><Icon name="arrow"/></div>
        <div className="route-modes">{it.legs.map((l, j) => <ModeBadge key={j} mode={l.mode} line={l.route?.shortName}/>)}<span className="route-meta">{it.transfers ? `${it.transfers} ${t.change}` : t.direct}{it.walkDistance ? ` · ${Math.round(it.walkDistance)} m walk` : ''}</span></div>
        <div className="route-bottom"><span>{(stored?.sample ?? query?.sample) ? 'Illustrative sample' : 'Timetable / estimates from provider'}</span><strong>{fare.status === 'complete' ? formatMoney(fare.total, fare.currency, locale) : 'Check fare'}</strong></div>
      </button>
      <div className="route-actions">{stored ? <><button onClick={() => { const next = saved.filter(s => s.id !== stored.id); setSaved(next); notifyStorage('saved', next); }}>{t.remove}</button><button onClick={() => { setWhenType('now'); void search(stored.from, stored.to); }}>Search again <Icon name="arrow" size={14}/></button></> : <button onClick={() => saveJourney(it)}><Icon name="saved" size={16}/>{t.save}</button>}</div>
    </article>;
  }
  const sorted = result ? [...result.itineraries].sort((a, b) => prefs.fewerChanges ? a.transfers - b.transfers || a.duration - b.duration : prefs.lessWalking ? a.walkDistance - b.walkDistance || a.duration - b.duration : a.duration - b.duration) : [];

  return <><a className="skip-link" href="#content">Skip to content</a><header className="header"><a className="brand" href="#plan" onClick={() => navigate('plan')} aria-label="VIA home">via<span className="brand-dot">↗</span></a><span className="brand-caption">a better way<br/>to go places.</span><nav aria-label="Main navigation">{(['plan', 'departures', 'trips', 'saved'] as View[]).map(v => <a key={v} href={'#' + v} aria-current={view === v ? 'page' : undefined} onClick={() => navigate(v)}><Icon name={v}/><span>{t[v]}</span>{v === 'saved' && saved.length > 0 && <span className="count">{saved.length}</span>}</a>)}</nav><div className="header-end"><label className="language"><Icon name="globe" size={17}/><span className="sr-only">{t.language}</span><select aria-label={t.language} value={locale} onChange={e => setLocale(e.target.value as Locale)}><option value="en">EN</option><option value="fi">FI</option><option value="sv">SV</option></select></label><button className="icon-button" onClick={() => { setBackendDraft(backend); setSettings(true); }} aria-label={t.settings}><Icon name="settings"/></button></div></header>
    <div className="workspace"><div className="content-panel"><main id="content" tabIndex={-1}>
      {!online && <div className="notice" role="status">{t.offline}</div>}
      <div className={'preview-strip ' + (backend ? 'connected' : '')}><span className="status-dot"/><span>{backend ? t.live : t.sample}</span><button onClick={() => setSettings(true)}>{backend ? 'Configure' : 'How it works'}<Icon name="arrow" size={13}/></button></div>
      {view === 'plan' && !selected && <>
        <section className="hero"><div className="eyebrow"><span/>FINLAND. AND THEN, FURTHER.</div><h1>{t.headline}<br/><em>{t.headline2}</em><span className="hero-asterisk">✳</span></h1><p>{t.subtitle}</p></section>
        <form className="search-card" onSubmit={e => { e.preventDefault(); void search(); }}>
          <div className="place-inputs"><PlaceField id="from" label={t.from} value={from} onChange={setFrom} backend={backend} locale={locale}/><div className="place-divider"/><PlaceField id="to" label={t.to} value={to} onChange={setTo} backend={backend} locale={locale}/><button type="button" className="swap-button" aria-label="Swap origin and destination" onClick={() => { setFrom(to); setTo(from); }}><Icon name="swap" size={18}/></button></div>
          <div className="search-controls"><label className="when-select"><Icon name="departures" size={17}/><span className="sr-only">Journey time</span><select aria-label="Journey time" value={whenType} onChange={e => setWhenType(e.target.value as When['type'])}><option value="now">{t.now}</option><option value="depart">{t.depart}</option><option value="arrive">{t.arrive}</option></select></label><button type="button" className="text-button" aria-expanded={options} onClick={() => setOptions(!options)}><Icon name="settings" size={17}/>{t.options}</button></div>
          {whenType !== 'now' && <label className="date-field">{t.date}<input aria-label={t.date} type="datetime-local" required value={whenAt} onChange={e => setWhenAt(e.target.value)}/></label>}
          {options && <div className="preferences">{(['wheelchair', 'fewerChanges', 'lessWalking'] as const).map((p, i) => <label key={p}><input type="checkbox" checked={prefs[p]} onChange={e => setPrefs({ ...prefs, [p]: e.target.checked })}/>{[t.wheelchair, t.fewer, t.walking][i]}</label>)}{prefs.wheelchair && <small>Accessibility depends on operator data. Preview journeys have no verified accessibility information.</small>}</div>}
          <div className="transport-modes" role="group" aria-label="Transport modes">{MODES.map(m => <button type="button" key={m} aria-label={MODE_NAMES[m]} aria-pressed={prefs.modes.includes(m)} className={prefs.modes.includes(m) ? 'selected' : ''} onClick={() => setPrefs({ ...prefs, modes: prefs.modes.includes(m) ? prefs.modes.filter(x => x !== m) : [...prefs.modes, m] })}><Icon name={m} size={19}/><span>{MODE_NAMES[m]}</span></button>)}</div>
          <button type="submit" className="primary search-submit" disabled={busy}>{busy ? t.loading : t.search}<Icon name="arrow"/></button>
        </form>
        {!backend && <p className="sample-notice"><span className="tiny-dot"/>{t.preview}</p>}
        {error && <div className="notice error" role="alert">{error}</div>}
        {result && <section className="results" aria-live="polite"><div className="section-title"><h2>{t.routes}</h2><span>{sorted.length} options</span></div>{result.relaxed?.length ? <div className="notice">The provider relaxed these preferences: {result.relaxed.join(', ')}. Check each journey carefully.</div> : null}{result.issues.includes('NEEDS_RIDE') && <div className="notice">A car or taxi ride is needed for part of this journey. Check every leg.</div>}{sorted.length ? sorted.map((it, i) => routeCard(it, i)) : <div className="empty"><Icon name="plan" size={35}/><h3>{t.noRoutes}</h3><p>{t.noRoutesSub}</p></div>}<p className="source-note">{t.source}: {result.source} · Retrieved {formatClock(result.fetchedAt, locale)}</p></section>}
        {!result && !busy && <section className="popular"><div className="section-title"><h2>{t.popular}</h2><span>↗</span></div><p>{t.popularSub}</p><div className="destination-grid">{[1, 2, 3].map((n, i) => <button key={n} className={'destination-card destination-' + i} onClick={() => void search(PLACES[0]!, PLACES[n]!)}><span className="destination-art" aria-hidden="true">{i === 0 ? <svg viewBox="0 0 150 100"><path d="M10 77h130M42 77V58h65v19M55 58V46h39v12M74 46V19m-8 9h16M23 77V65m103 12V65"/><path d="m49 35 26-9 27 9-27-4z"/></svg> : i === 1 ? <svg viewBox="0 0 150 100"><path d="M10 78h130M23 78V31h24v47M54 78V47h32v31M94 78V22h27v56M21 31h28M92 22h31M32 31V17m72 5V11M26 41h17m-17 9h17m-17 9h17m-17 9h17M99 35h17m-17 11h17m-17 11h17m-17 11h17"/></svg> : <svg viewBox="0 0 150 100"><path d="M10 78h130M35 78V50h80v28M50 50V35h50v15M65 35V20h20v15M75 20V8M22 78V59h13m80 0h13v19M65 78V59h20v19M42 59h6m54 0h6M72 29h6"/></svg>}</span><span>{PLACES[n]!.name}<Icon name="arrow" size={15}/></span><small>{['City to sky', 'A change of scenery', 'Follow the river'][i]}</small></button>)}</div></section>}
        <section className="coverage-card"><div><span className="eyebrow">MANY OPERATORS. ONE JOURNEY.</span><h2>{t.coverage}</h2><p>{t.coverageSub}</p><button className="text-button" onClick={() => navigate('about')}>Meet VIA <Icon name="arrow" size={16}/></button></div><span className="coverage-symbol" aria-hidden="true">↗</span></section>
      </>}
      {view === 'plan' && selected && <section className="detail-view"><button className="text-button back-button" onClick={() => setSelected(undefined)}>← {t.back}</button><span className="eyebrow">{query?.sample ? 'ILLUSTRATIVE SAMPLE' : 'YOUR JOURNEY'}</span><h1 className="page-title">{query?.from.name}<span>to {query?.to.name}</span></h1><p>{new Date(selected.start).toLocaleDateString(locale, { timeZone: 'Europe/Helsinki', day: 'numeric', month: 'long', year: 'numeric' })} · All times in Finland</p>{query?.sample && <div className="notice">{t.preview}</div>}{new Date(selected.start).getTime() < now && <div className="notice">This journey is in the past. Search again for current information.</div>}<div className="detail-summary"><strong>{formatClock(selected.start, locale)} → {formatClock(selected.end, locale)}</strong><span>{Math.round(selected.duration / 60)} min · {selected.transfers ? `${selected.transfers} ${t.change}` : t.direct}</span></div><ol className="timeline">{selected.legs.map((l, i) => <li key={i}><div className="timeline-time">{formatClock(l.start.estimated || l.start.scheduled, locale)}</div><div className="timeline-leg"><h3>{l.from.name}</h3>{l.from.platform && <small>Platform {l.from.platform}</small>}<div><ModeBadge mode={l.mode} line={l.route?.shortName}/><span>{l.agency?.name}</span></div><p>{l.headsign ? `Towards ${l.headsign}` : MODE_NAMES[l.mode]} · {Math.round(l.duration / 60)} min</p><p className="muted">{l.realtime === 'cancelled' ? 'CANCELLED' : l.realtime === 'live' && Date.parse(result?.fetchedAt || '') > now - 90000 ? 'Realtime estimate' : 'Scheduled / live status unverified'} · Accessibility: {l.tripWheelchair || 'unknown'}</p>{l.alerts.map(a => <div className="notice" key={a.id}>{a.header}</div>)}{(() => { const advice = ticketAdvice(l, locale); const url = advice?.url; return url && /^https?:\/\//i.test(url) ? <a href={url} target="_blank" rel="noreferrer">{t.operator} <Icon name="external" size={13}/></a> : <p className="muted">Fare unavailable. Check directly with {l.agency?.name || 'the operator'}.</p>; })()}</div></li>)}<li><div className="timeline-time">{formatClock(selected.end, locale)}</div><div className="timeline-leg final"><h3>{selected.legs.at(-1)?.to.name}</h3><p>You’ve arrived.</p></div></li></ol><div className="detail-actions"><button className="primary" onClick={() => saveJourney(selected)}><Icon name="saved"/>{t.save}</button><button className="secondary" onClick={() => void share()}>{t.share}</button><button className="secondary" onClick={() => calendar(selected, !!query?.sample)}>{t.calendar}</button></div></section>}
      {view === 'departures' && <section className="subpage"><span className="eyebrow">A MOMENT. A NEW DIRECTION.</span><h1 className="page-title">{t.departuresTitle}</h1><p>{t.departuresSub}</p><form className="station-form" onSubmit={showDepartures}><PlaceField id="station" label="Station" value={station} onChange={p => { setStation(p); setDepartures(null); }} backend={backend} locale={locale}/><button className="primary" disabled={busy}>{busy ? t.loading : t.show}<Icon name="arrow"/></button></form>{!backend && <div className="notice">{t.preview}</div>}{error && <div className="notice error" role="alert">{error}</div>}{alerts.map(a => <div className="notice" key={a.id}><strong>{a.header}</strong><p>{a.description}</p></div>)}{departures && <><div className="section-title"><h2>{station?.name}</h2><span>{departures.length} departures</span></div><div className="departure-list">{departures.map((d, i) => <article key={i}><ModeBadge mode={d.mode} line={d.line}/><div><strong>{d.headsign}</strong><small>{d.stop.name}{d.stop.platform ? ` · Platform ${d.stop.platform}` : ''}</small></div><div><strong>{formatClock(new Date(d.at).toISOString(), locale)}</strong><small>{!backend ? 'Sample' : d.status === 'cancelled' ? 'Cancelled' : d.status === 'live' ? 'Estimate' : 'Scheduled'}</small></div></article>)}{!departures.length && <div className="empty"><p>No departures found. Try another station or connect a live backend.</p></div>}</div><p className="source-note">{departureSource}</p></>}</section>}
      {view === 'saved' && <section className="subpage"><span className="eyebrow">READY WHEN YOU ARE.</span><h1 className="page-title">{t.savedTitle}</h1><p>{t.savedSub}</p>{saved.length ? <div className="saved-list">{saved.map((s, i) => <div key={s.id}><h2 className="saved-heading">{s.from.name} → {s.to.name}</h2>{routeCard(s.itinerary, i, s)}</div>)}</div> : <div className="empty saved-empty"><Icon name="saved" size={42}/><h2>{t.emptySaved}</h2><p>{t.emptySavedSub}</p><button className="primary" onClick={() => navigate('plan')}>{t.plan}<Icon name="arrow"/></button></div>}</section>}
      {view === 'trips' && <section className="subpage"><span className="eyebrow">TAKE THE SCENIC ROUTE.</span><h1 className="page-title">{t.tripsTitle}</h1><p>{t.tripsSub}</p><div className="trip-stops">{tripStops.map((p, i) => <div key={i} className="trip-stop"><span className="stop-number">{String(i + 1).padStart(2, '0')}</span><label><span className="sr-only">Stop {i + 1}</span><select aria-label={`Stop ${i + 1}`} value={p.name} onChange={e => updateTrip(tripStops.map((x, j) => i === j ? PLACES.find(y => y.name === e.target.value)! : x))}>{PLACES.map(x => <option key={x.name}>{x.name}</option>)}</select></label><button className="icon-button" aria-label={`Remove stop ${i + 1}`} disabled={tripStops.length <= 2} onClick={() => updateTrip(tripStops.filter((_, j) => j !== i))}><Icon name="close" size={16}/></button>{i < tripStops.length - 1 && <button className="trip-leg" onClick={() => void search(p, tripStops[i + 1]!)}>{t.tripPlan}<Icon name="arrow" size={15}/></button>}</div>)}</div><div className="trip-actions"><button className="primary" disabled={tripStops.length >= 8} onClick={() => updateTrip([...tripStops, PLACES.find(p => !tripStops.some(x => x.name === p.name)) || PLACES[0]!])}><Icon name="plus"/>{t.add}</button><button className="text-button" onClick={() => updateTrip([PLACES[0]!, PLACES[2]!])}>{t.reset}</button></div><div className="notice">Each leg is planned independently. Choose your departure time for each leg, allowing enough time to change. Accommodation and tickets are arranged separately.</div></section>}
      {view === 'about' && <section className="subpage about"><span className="eyebrow">A BIGGER PICTURE OF GETTING THERE.</span><h1 className="page-title">Many connections.<br/><em>One little app.</em></h1><p className="intro">VIA brings local and long-distance public transport into one journey planner. Starting with Finland. Built with room to go further.</p><div className="about-modes">{MODES.map(m => <ModeBadge key={m} mode={m}/>)}</div><h2>What’s here today</h2><p>This GitHub Pages app is a functional product preview with illustrative journeys, a map, departures, saved journeys and multi-stop planning. Preview times, route numbers and durations are sample content. They must not be used for travel.</p><p>The included Next.js application and API integrate Digitransit’s Finnish routing datasets. Live routing needs a deployed backend and a server-side API key. Coverage, accessibility, fares and realtime information depend on each operator’s published data.</p><h2>One search, with the right boundaries</h2><p>VIA plans journeys. Tickets are purchased through operators; a single ticket for all Finnish transport is not available here. Flights, international providers, payments and synced accounts are future integrations.</p><h2>Your places stay yours</h2><p>No account, analytics or advertising. Saved journeys, settings and trip stops are stored in this browser. You can remove saved journeys individually. Map requests go directly to OpenFreeMap; search coordinates and queries go to your configured backend only when live mode is enabled. Shared links can contain journey endpoints.</p><p>This is a development preview. Before a live public launch, configure the service operator’s name and privacy contact, review provider licences, add monitoring and shared rate limits, and verify live results.</p><h2>From Finland, further</h2><p>The backend uses a provider interface so more countries can be added without rebuilding the app. Each new country needs licensed timetable feeds, a routing provider, fare rules and local validation. Worldwide coverage is a roadmap, not a current claim.</p><a className="source-link" href="https://github.com/Sucram14/via-finland" target="_blank" rel="noreferrer">Explore the project on GitHub<Icon name="external" size={16}/></a><h2>Built on open connections</h2><p>Routing integration: <a href="https://digitransit.fi/en/developers/">Digitransit</a>. Map: <a href="https://openfreemap.org/">OpenFreeMap</a>, © OpenMapTiles, © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>. Inspired by the VIA example provided for this project. Independent of HSL and transport operators.</p></section>}
    </main><footer><span className="footer-logo">via ↗</span><span>A little closer to everywhere.</span><button onClick={() => navigate('about')}>About & privacy</button></footer></div>
    <div className={'map-wrap ' + (showMobileMap ? 'mobile-map-open' : '')}><Suspense fallback={<div className="map-loading">Opening Finland…</div>}><TransitMap from={query?.from} to={query?.to} itinerary={selected || sorted[0]} sample={query?.sample ?? !backend}/></Suspense><button className="mobile-map-close secondary" onClick={() => setShowMobileMap(false)}>Back to journey</button></div></div>
    <button className="mobile-map-toggle" onClick={() => setShowMobileMap(true)}><Icon name="globe" size={18}/>Map</button>
    <div className="toast" role="status" aria-live="polite" hidden={!toast}><Icon name="check" size={18}/>{toast}</div>
    {settings && <Dialog title={t.settings} close={() => setSettings(false)}><p className="dialog-intro">Preview works straight away. Connect the included server for live journey planning.</p><form onSubmit={connectBackend}><label className="backend-label">Live backend URL<input type="url" placeholder="https://your-via-backend.example" value={backendDraft} onChange={e => setBackendDraft(e.target.value)}/></label><p className="muted">Leave empty for preview mode. Your backend must allow this site’s origin through ALLOWED_ORIGINS. Keep the Digitransit key on the server.</p><button className="primary">Save connection<Icon name="arrow"/></button></form><hr/><p><strong>Included in this project</strong></p><p>Finland routing API · provider adapters · input validation · rate limits · realtime handling · tests · Pages deployment · production setup guide.</p><a href="https://github.com/Sucram14/via-finland#running-live-routing" target="_blank" rel="noreferrer">Read setup instructions ↗</a></Dialog>}
  </>;
}

createRoot(document.getElementById('root')!).render(<App/>);
if ('serviceWorker' in navigator && import.meta.env.PROD) window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* App remains available without offline caching. */ }); });
