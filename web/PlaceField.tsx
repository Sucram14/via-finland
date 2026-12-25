import { useEffect, useRef, useState } from 'react';
import type { Locale, Place } from '../src/domain/types';
import { PLACES, request } from './data';

const display = (place: Place | null) => place ? (place.kind === 'address' || place.kind === 'street' ? place.label : place.name) : '';

export function PlaceField({ label, value, onChange, backend, locale, id }: { label: string; value: Place | null; onChange: (p: Place | null) => void; backend: string; locale: Locale; id: string }) {
  const [text, setText] = useState(display(value));
  const [remote, setRemote] = useState<{ key: string; places: Place[]; error?: string } | null>(null);
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const typing = useRef(false);
  const key = `${backend}|${locale}|${text}`;
  useEffect(() => { if (typing.current) { typing.current = false; return; } setText(display(value)); }, [value]);
  const matches = backend
    ? remote?.key === key ? remote.places : []
    : PLACES.filter(p => (p.name + p.area).toLowerCase().includes(text.toLowerCase())).slice(0, 7);
  const failure = remote?.key === key ? remote.error : undefined;
  const pending = !!backend && text.trim().length >= 2 && text !== display(value) && remote?.key !== key;
  useEffect(() => {
    if (!backend || text.trim().length < 2 || text === display(value)) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      request<{ places: Place[] }>(backend, `geocode?q=${encodeURIComponent(text)}&lang=${locale}`, { signal: controller.signal })
        .then(r => { if (!controller.signal.aborted) setRemote({ key, places: r.places }); })
        .catch(e => { if (!controller.signal.aborted) setRemote({ key, places: [], error: e instanceof Error ? e.message : 'Address search is unavailable.' }); });
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [text, backend, locale, value, key]);
  function choose(place: Place) { typing.current = false; setText(display(place)); onChange(place); setFocused(false); setActive(-1); inputRef.current?.focus(); }
  const hint = backend
    ? locale === 'fi' ? 'Katuosoite, numero ja paikkakunta' : locale === 'sv' ? 'Gatuadress, nummer och ort' : 'Street address, number and city'
    : 'Station or city · preview';
  return <div className="place-field"><span className={'field-dot ' + (id.includes('to') ? 'destination-dot' : '')}/><div>
    <label htmlFor={id}>{label}</label>
    <input ref={inputRef} id={id} role="combobox" autoComplete="off" placeholder={hint} value={text}
      aria-expanded={focused} aria-controls={id + '-list'} aria-autocomplete="list" aria-busy={pending}
      aria-activedescendant={focused && active >= 0 && active < matches.length ? id + '-option-' + active : undefined}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      onChange={e => { typing.current = value !== null; setText(e.target.value); setActive(-1); onChange(null); setFocused(true); }}
      onKeyDown={e => {
        if (e.key === 'Escape') setFocused(false);
        if (e.key === 'ArrowDown') { e.preventDefault(); setFocused(true); setActive(a => Math.min(a + 1, matches.length - 1)); }
        if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); }
        if (e.key === 'Enter' && focused && matches.length) { e.preventDefault(); choose(matches[active >= 0 && active < matches.length ? active : 0]!); }
      }}/>
  </div>{focused && <div className="suggestions" role="listbox" id={id + '-list'} aria-label={label}>
    {matches.map((place, i) => <button key={`${place.id || place.label}|${place.lat}|${place.lon}`} id={id + '-option-' + i} type="button" role="option" aria-selected={i === active} onMouseDown={e => e.preventDefault()} onClick={() => choose(place)}><span aria-hidden="true">⌖</span><span><strong>{place.name}</strong><small>{place.label}{place.area && !place.label.includes(place.area) ? ` · ${place.area}` : ''}</small></span></button>)}
    {pending && <p role="status">Searching Finnish addresses…</p>}
    {failure && <p role="alert">{failure}</p>}
    {!pending && !matches.length && !failure && <p>{backend ? text.trim().length < 2 ? 'Type a street address and city, for example Mannerheimintie 1, Helsinki.' : 'No matching addresses found. Include the street number and city.' : 'The preview supports selected Finnish stations.'}</p>}
  </div>}</div>;
}
