import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { formatPrice } from '../lib/format';
import { normalizeCity, shippingQuote } from '../lib/shipping';
import type { Carrier } from '../lib/types';

const MAX_RESULTS = 8;

/** « akrach-RABAT » → { place: « Akrach », area: « Rabat » } ; « Fès » → { place: « Fès » } */
function splitName(name: string, known: Set<string>) {
  const m = name.match(/^(.+?)\s*-\s*([^-]+)$/);
  if (m) {
    const [, left, right] = m;
    const looksLikeArea =
      known.has(normalizeCity(right)) || (right.length > 2 && right === right.toUpperCase()) || /\s/.test(left.trim());
    if (looksLikeArea) return { place: pretty(left), area: pretty(right) };
  }
  return { place: pretty(name), area: '' };
}

/** Majuscules propres sans toucher aux noms déjà bien écrits (« Béni Mellal ») */
function pretty(s: string) {
  const t = s.trim();
  if (t !== t.toUpperCase() && t !== t.toLowerCase()) return t.charAt(0).toUpperCase() + t.slice(1);
  return t
    .toLowerCase()
    .replace(/(^|[\s'(-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());
}

/** Met en gras la partie tapée (accents ignorés) */
function highlight(text: string, query: string): ReactNode {
  const q = normalizeCity(query);
  if (!q) return text;
  // un caractère du texte = un caractère comparé (accents retirés un par un, longueur conservée)
  const plain = [...text]
    .map((ch) => {
      const c = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      return c.length === 1 && /[a-z0-9]/.test(c) ? c : ' ';
    })
    .join('');
  const idx = plain.indexOf(q);
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark>{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
}

interface Props {
  value: string;
  onChange: (city: string) => void;
  cities: string[];
  mainCities: string[];
  carriers: Carrier[];
  subtotal: number;
}

/**
 * Champ ville avec suggestions : grandes villes d'abord, partie tapée en gras,
 * localité / région séparées, et prix de livraison le plus bas.
 */
export default function CityPicker({ value, onChange, cities, mainCities, carriers, subtotal }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);

  const mainSet = useMemo(() => new Set(mainCities.map(normalizeCity)), [mainCities]);

  const results = useMemo(() => {
    const q = normalizeCity(value);
    if (!q) return [];
    const scored: { city: string; score: number }[] = [];
    for (const city of cities) {
      const n = normalizeCity(city);
      let score: number;
      if (n === q) score = 0;
      else if (n.startsWith(q)) score = 1;
      else if (n.split(' ').some((w) => w.startsWith(q))) score = 2;
      else if (n.includes(q)) score = 3;
      else continue;
      if (!mainSet.has(n)) score += 0.5; // grandes villes avant les localités
      scored.push({ city, score });
    }
    scored.sort((a, b) => a.score - b.score || a.city.length - b.city.length || a.city.localeCompare(b.city, 'fr'));
    return scored.slice(0, MAX_RESULTS).map((s) => s.city);
  }, [value, cities, mainSet]);

  const cheapest = (city: string) => {
    let best: number | null = null;
    for (const c of carriers) {
      const q = shippingQuote(c, city, subtotal);
      if (q && (best === null || q.price < best)) best = q.price;
    }
    return best;
  };

  const exact = cities.some((c) => normalizeCity(c) === normalizeCity(value));
  // ville choisie : on l'affiche joliment (« Akrach, Rabat ») sans changer la valeur envoyée
  const shown = useMemo(() => {
    if (!exact) return value;
    const { place, area } = splitName(value, mainSet);
    return area ? `${place}, ${area}` : place;
  }, [exact, value, mainSet]);
  const show = open && value.trim() !== '' && !(exact && results.length === 1);

  const pick = (city: string) => {
    onChange(city);
    setOpen(false);
  };

  return (
    <div className="city-picker">
      <div className="city-input">
        <i className="bi bi-geo-alt" aria-hidden="true" />
        <input
          className="form-control"
          required
          value={shown}
          role="combobox"
          aria-expanded={show}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          placeholder="Tapez les premières lettres de votre ville…"
          onChange={(e) => {
            onChange(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(e) => {
            if (!show || results.length === 0) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              const next = (active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
              setActive(next);
              listRef.current?.children[next]?.scrollIntoView({ block: 'nearest' });
            } else if (e.key === 'Enter') {
              e.preventDefault();
              pick(results[active]);
            } else if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
        />
        {exact && <i className="bi bi-check-circle-fill city-ok" aria-label="Ville reconnue" />}
      </div>

      {show && (
        <ul className="city-list" id={listId} role="listbox" ref={listRef}>
          {results.length === 0 ? (
            <li className="city-empty">
              <i className="bi bi-search" /> Aucune ville ne correspond à « {value} »
            </li>
          ) : (
            results.map((city, i) => {
              const { place, area } = splitName(city, mainSet);
              const price = cheapest(city);
              const isMain = mainSet.has(normalizeCity(city));
              return (
                <li
                  key={city}
                  role="option"
                  aria-selected={i === active}
                  className={`city-opt${i === active ? ' is-active' : ''}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pick(city);
                  }}
                  onMouseEnter={() => setActive(i)}
                >
                  <span className={`city-ico${isMain ? ' is-main' : ''}`}>
                    <i className={`bi ${isMain ? 'bi-buildings' : 'bi-geo-alt'}`} />
                  </span>
                  <span className="city-txt">
                    <strong>{highlight(place, value)}</strong>
                    {area && <small>Région {/^[aeiouyhâéèêîïôûAEIOUYHÂÉÈÊÎÏÔÛ]/.test(area) ? 'd’' : 'de '}{area}</small>}
                  </span>
                  {price !== null && (
                    <span className={`city-price${price === 0 ? ' is-free' : ''}`}>
                      {price === 0 ? 'Offerte' : <>dès {formatPrice(price)}</>}
                    </span>
                  )}
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
