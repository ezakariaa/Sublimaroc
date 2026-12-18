import { useMemo, useState, type FormEvent } from 'react';
import { Modal, Spinner } from 'react-bootstrap';
import { api } from '../../lib/api';
import { MOROCCAN_CITIES } from '../../lib/cities';
import { normalizeCity, parseCities } from '../../lib/shipping';
import type { Carrier } from '../../lib/types';

/** Zone en cours d'édition : les villes restent du texte libre (« Rabat, Salé, Témara ») */
interface ZoneDraft {
  id: string;
  citiesText: string;
  price: string;
  delay: string;
}

interface Draft {
  name: string;
  description: string;
  delay: string;
  freeFrom: string;
  trackingUrl: string;
  active: boolean;
  zones: ZoneDraft[];
}

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
const emptyZone = (): ZoneDraft => ({ id: newId(), citiesText: '', price: '', delay: '' });

function toDraft(c: Carrier | null): Draft {
  if (!c) return { name: '', description: '', delay: '24 à 72 h', freeFrom: '', trackingUrl: '', active: true, zones: [emptyZone()] };
  return {
    name: c.name,
    description: c.description,
    delay: c.delay,
    freeFrom: c.freeFrom === null ? '' : String(c.freeFrom),
    trackingUrl: c.trackingUrl,
    active: c.active,
    zones: c.zones.length
      ? c.zones.map((z) => ({ id: z.id, citiesText: z.cities.join(', '), price: String(z.price), delay: z.delay }))
      : [emptyZone()],
  };
}

const num = (v: string) => Number(v.replace(',', '.'));

export default function CarrierFormModal({
  carrier,
  nextOrder,
  onClose,
  onSaved,
}: {
  carrier: Carrier | null;
  nextOrder: number;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(carrier));
  const [filter, setFilter] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const setZone = (id: string, changes: Partial<ZoneDraft>) =>
    setDraft((d) => ({ ...d, zones: d.zones.map((z) => (z.id === id ? { ...z, ...changes } : z)) }));

  // Villes en double entre deux zones (signalées en direct)
  const { duplicates, totalCities, usedKeys } = useMemo(() => {
    const seen = new Map<string, number>();
    for (const z of draft.zones) for (const c of parseCities(z.citiesText)) seen.set(normalizeCity(c), (seen.get(normalizeCity(c)) ?? 0) + 1);
    return {
      duplicates: new Set([...seen].filter(([, n]) => n > 1).map(([k]) => k)),
      totalCities: [...seen.values()].reduce((a, b) => a + b, 0),
      usedKeys: new Set(seen.keys()),
    };
  }, [draft.zones]);

  const missingCities = MOROCCAN_CITIES.filter((c) => c !== 'Autre' && !usedKeys.has(normalizeCity(c)));

  const term = normalizeCity(filter);
  const visible = term ? draft.zones.filter((z) => normalizeCity(z.citiesText).includes(term)) : draft.zones;

  const addZone = () => {
    setFilter('');
    setDraft((d) => ({ ...d, zones: [...d.zones, emptyZone()] }));
  };
  const removeZone = (id: string) => setDraft((d) => ({ ...d, zones: d.zones.filter((z) => z.id !== id) }));
  const addMissingTo = (id: string) => {
    const z = draft.zones.find((x) => x.id === id);
    if (!z) return;
    setZone(id, { citiesText: [...parseCities(z.citiesText), ...missingCities].join(', ') });
    setInfo(`${missingCities.length} ville(s) ajoutée(s) à la zone.`);
  };

  /** Fusionne les zones qui ont le même prix et le même délai */
  const mergeSamePrice = () => {
    const groups = new Map<string, ZoneDraft>();
    for (const z of draft.zones) {
      const key = `${num(z.price)}|${z.delay.trim().toLowerCase()}`;
      const g = groups.get(key);
      if (g) g.citiesText = parseCities(`${g.citiesText}, ${z.citiesText}`).join(', ');
      else groups.set(key, { ...z, citiesText: parseCities(z.citiesText).join(', ') });
    }
    const zones = [...groups.values()];
    setInfo(`${draft.zones.length - zones.length} zone(s) regroupée(s). Pensez à enregistrer.`);
    set('zones', zones);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!draft.name.trim()) return setError('Indiquez le nom du transporteur.');
    const zones = draft.zones
      .map((z) => ({ id: z.id, cities: parseCities(z.citiesText), price: num(z.price || '0'), delay: z.delay.trim() }))
      .filter((z) => z.cities.length > 0);
    if (!zones.length) return setError('Ajoutez au moins une zone avec ses villes et son prix.');
    if (zones.some((z) => !Number.isFinite(z.price) || z.price < 0)) return setError('Un prix de zone est invalide.');
    if (duplicates.size) return setError('Une ville figure dans deux zones. Gardez-la dans une seule zone.');
    const freeFrom = draft.freeFrom.trim() === '' ? null : num(draft.freeFrom);
    if (freeFrom !== null && (!Number.isFinite(freeFrom) || freeFrom < 0)) return setError('Le montant de livraison gratuite est invalide.');

    const body = {
      name: draft.name.trim(),
      description: draft.description.trim(),
      delay: draft.delay.trim(),
      freeFrom,
      trackingUrl: draft.trackingUrl.trim(),
      active: draft.active,
      zones,
      order: carrier?.order ?? nextOrder,
    };
    setSaving(true);
    try {
      if (carrier) await api.put(`/carriers/${carrier.id}`, body);
      else await api.post('/carriers', body);
      onSaved(carrier ? `Transporteur « ${body.name} » mis à jour.` : `Transporteur « ${body.name} » ajouté.`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal show onHide={onClose} centered scrollable size="lg" dialogClassName="optm-dialog car-dialog" contentClassName="optm-content">
      <form onSubmit={onSubmit} className="option-modal-form" noValidate>
        <div className="optm-head">
          <span className="optm-head-icon car-head-icon">
            <i className="bi bi-truck" />
          </span>
          <div className="optm-head-text">
            <span className="optm-eyebrow">{carrier ? 'Modifier le transporteur' : 'Nouveau transporteur'}</span>
            <h2>{draft.name.trim() || 'Sans nom'}</h2>
          </div>
          <button type="button" className="optm-close" onClick={onClose} aria-label="Fermer">
            <i className="bi bi-x-lg" />
          </button>
        </div>

        <Modal.Body className="optm-body">
          {error && (
            <div className="optm-error" role="alert">
              <i className="bi bi-exclamation-circle" />
              {error}
            </div>
          )}
          {info && (
            <div className="car-info" role="status">
              <i className="bi bi-info-circle" /> {info}
              <button type="button" onClick={() => setInfo(null)} aria-label="Fermer">
                <i className="bi bi-x" />
              </button>
            </div>
          )}

          {/* 1. Transporteur */}
          <section className="optm-section">
            <div className="optm-label">
              <span className="optm-step">1</span> Transporteur
            </div>
            <div className="car-grid">
              <label className="car-field car-span-2">
                <span>Nom</span>
                <input
                  className="optm-input optm-input-lg"
                  maxLength={120}
                  placeholder="ex : Amana, CTM Messagerie, Livreur Khouribga…"
                  value={draft.name}
                  onChange={(e) => set('name', e.target.value)}
                  autoFocus={!carrier}
                />
              </label>
              <label className="car-field car-span-2">
                <span>
                  Description <small>facultatif, affichée au client</small>
                </span>
                <input
                  className="optm-input"
                  maxLength={300}
                  placeholder="ex : Livraison à domicile, paiement à la réception"
                  value={draft.description}
                  onChange={(e) => set('description', e.target.value)}
                />
              </label>
              <label className="car-field">
                <span>Délai par défaut</span>
                <input className="optm-input" maxLength={120} placeholder="ex : 24 à 48 h" value={draft.delay} onChange={(e) => set('delay', e.target.value)} />
              </label>
              <label className="car-field">
                <span>
                  Livraison gratuite dès <small>vide = jamais</small>
                </span>
                <div className="car-money">
                  <input
                    className="optm-input"
                    inputMode="decimal"
                    placeholder="ex : 400"
                    value={draft.freeFrom}
                    onChange={(e) => set('freeFrom', e.target.value.replace(/[^\d.,]/g, ''))}
                  />
                  <span>DH</span>
                </div>
              </label>
            </div>
          </section>

          {/* 2. Zones */}
          <section className="optm-section">
            <div className="optm-label-row">
              <div className="optm-label">
                <span className="optm-step">2</span> Zones et prix
                <span className="car-count">
                  {draft.zones.length} zone{draft.zones.length > 1 ? 's' : ''} · {totalCities} ville{totalCities > 1 ? 's' : ''}
                </span>
              </div>
              <div className="d-flex gap-2 flex-wrap">
                {draft.zones.length > 1 && (
                  <button type="button" className="car-mini-btn" onClick={mergeSamePrice} title="Fusionne les zones qui ont le même prix et le même délai">
                    <i className="bi bi-intersect" /> Regrouper par prix
                  </button>
                )}
                <button type="button" className="car-mini-btn is-primary" onClick={addZone}>
                  <i className="bi bi-plus-lg" /> Ajouter une zone
                </button>
              </div>
            </div>
            <p className="optm-hint">
              Mettez dans une même zone toutes les villes qui ont le même prix, séparées par des virgules. Une ville ne peut être que dans une
              seule zone. Laissez le délai vide pour utiliser le délai par défaut.
            </p>

            {draft.zones.length > 4 && (
              <input className="optm-input mb-2" type="search" placeholder="Rechercher une ville…" value={filter} onChange={(e) => setFilter(e.target.value)} />
            )}

            <div className="car-zone-list">
              {visible.map((z) => {
                const cities = parseCities(z.citiesText);
                const index = draft.zones.indexOf(z) + 1;
                return (
                  <div key={z.id} className="car-zone-edit">
                    <div className="car-zone-edit-head">
                      <span className="car-zone-num">Zone {index}</span>
                      <div className="car-money car-zone-price-input">
                        <input
                          className="optm-input"
                          inputMode="decimal"
                          placeholder="Prix"
                          aria-label={`Prix de la zone ${index}`}
                          value={z.price}
                          onChange={(e) => setZone(z.id, { price: e.target.value.replace(/[^\d.,]/g, '') })}
                        />
                        <span>DH</span>
                      </div>
                      <input
                        className="optm-input car-zone-delay"
                        maxLength={120}
                        placeholder={draft.delay ? `Délai : ${draft.delay}` : 'Délai'}
                        aria-label={`Délai de la zone ${index}`}
                        value={z.delay}
                        onChange={(e) => setZone(z.id, { delay: e.target.value })}
                      />
                      <button
                        type="button"
                        className="opt-action is-danger"
                        title="Supprimer la zone"
                        aria-label={`Supprimer la zone ${index}`}
                        disabled={draft.zones.length === 1}
                        onClick={() => removeZone(z.id)}
                      >
                        <i className="bi bi-trash3" />
                      </button>
                    </div>
                    <textarea
                      className="optm-input car-zone-cities"
                      rows={cities.length > 12 ? 4 : 2}
                      placeholder="ex : Casablanca, Mohammedia, Berrechid"
                      aria-label={`Villes de la zone ${index}`}
                      value={z.citiesText}
                      onChange={(e) => setZone(z.id, { citiesText: e.target.value })}
                    />
                    {cities.length > 0 && (
                      <div className="car-chips">
                        {cities.map((c) => (
                          <span key={c} className={duplicates.has(normalizeCity(c)) ? 'is-dup' : ''} title={duplicates.has(normalizeCity(c)) ? 'Déjà dans une autre zone' : undefined}>
                            {c}
                          </span>
                        ))}
                      </div>
                    )}
                    {missingCities.length > 0 && (
                      <button type="button" className="car-fill" onClick={() => addMissingTo(z.id)}>
                        <i className="bi bi-geo-alt" /> Ajouter les {missingCities.length} autres villes de la liste du site
                      </button>
                    )}
                  </div>
                );
              })}
              {visible.length === 0 && <div className="optm-empty">Aucune zone ne contient cette ville.</div>}
            </div>
          </section>

          {/* 3. Suivi & visibilité */}
          <section className="optm-section">
            <div className="optm-label">
              <span className="optm-step">3</span> Suivi et visibilité
            </div>
            <div className="car-grid">
              <label className="car-field car-span-2">
                <span>
                  Lien de suivi des colis <small>facultatif</small>
                </span>
                <input
                  className="optm-input"
                  maxLength={500}
                  placeholder="https://exemple.ma/suivi?colis={tracking}"
                  value={draft.trackingUrl}
                  onChange={(e) => set('trackingUrl', e.target.value)}
                />
                <small className="car-help">{'{tracking}'} sera remplacé par le numéro du colis.</small>
              </label>
              <div className="car-span-2">
                <div className="car-visibility" role="radiogroup" aria-label="Visibilité">
                  <button type="button" role="radio" aria-checked={draft.active} className={draft.active ? 'is-on' : ''} onClick={() => set('active', true)}>
                    <i className="bi bi-eye" /> Proposé aux clients
                  </button>
                  <button type="button" role="radio" aria-checked={!draft.active} className={!draft.active ? 'is-on is-off' : ''} onClick={() => set('active', false)}>
                    <i className="bi bi-eye-slash" /> Désactivé
                  </button>
                </div>
              </div>
            </div>
          </section>
        </Modal.Body>

        <div className="optm-foot">
          <span className="optm-foot-info">
            <i className="bi bi-cloud-check" /> Enregistré dans <code>carriers</code>
          </span>
          <div className="d-flex gap-2">
            <button type="button" className="espace-btn espace-btn-ghost" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="espace-btn espace-btn-primary" disabled={saving}>
              {saving ? <Spinner size="sm" /> : <i className="bi bi-check2" />}
              {carrier ? 'Enregistrer' : 'Ajouter le transporteur'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
