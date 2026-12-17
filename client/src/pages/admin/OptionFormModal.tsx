import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { Modal, Spinner } from 'react-bootstrap';
import IconPicker from '../../components/IconPicker';
import { api } from '../../lib/api';
import { suggestIcon } from '../../lib/optionIcons';
import type { OptionSet } from '../../lib/types';

type Draft = Omit<OptionSet, 'id' | 'createdAt' | 'updatedAt'>;
export const DEFAULT_HEX = '#cccccc';

interface Props {
  /** null : nouvelle option */
  option: OptionSet | null;
  onClose: () => void;
  onSaved: (name: string, created: boolean) => void;
}

const TYPES = [
  {
    key: 'select' as const,
    title: 'Boutons avec icônes',
    text: 'Tailles, finitions, formats…',
    icon: 'bi-ui-radios-grid',
  },
  {
    key: 'color' as const,
    title: 'Pastilles couleur',
    text: 'Couleurs de t-shirt, de mug…',
    icon: 'bi-palette',
  },
];

/** Fenêtre de saisie d'une option : un titre et ses valeurs (enregistrée dans la collection `options`) */
export default function OptionFormModal({ option, onClose, onSaved }: Props) {
  const [draft, setDraft] = useState<Draft>(() =>
    option ? { name: option.name, type: option.type, values: option.values.map((v) => ({ ...v })) } : { name: '', type: 'select', values: [] },
  );
  const [newValue, setNewValue] = useState('');
  const [newHex, setNewHex] = useState('#e5197e');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  const isColor = draft.type === 'color';

  /** Ajoute une ou plusieurs valeurs (séparées par des virgules : « S, M, L ») */
  const addValues = () => {
    const labels = newValue
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!labels.length) return;
    const existing = new Set(draft.values.map((v) => v.label.toLowerCase()));
    const fresh = [...new Set(labels)].filter((l) => !existing.has(l.toLowerCase()));
    if (fresh.length < labels.length) setError(`Déjà dans la liste : ${labels.filter((l) => existing.has(l.toLowerCase())).join(', ')}`);
    else setError(null);
    setDraft({
      ...draft,
      values: [...draft.values, ...fresh.map((label) => (isColor ? { label, hex: newHex } : { label, icon: suggestIcon(label) }))],
    });
    setNewValue('');
  };

  const onValueKey = (e: KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addValues();
    }
  };

  const setValue = (k: number, patch: Partial<Draft['values'][number]>) =>
    setDraft({ ...draft, values: draft.values.map((v, i) => (i === k ? { ...v, ...patch } : v)) });

  const removeValue = (k: number) => setDraft({ ...draft, values: draft.values.filter((_, i) => i !== k) });

  /** Remplit les icônes manquantes d'après le libellé (Bois → arbre, Cœur → cœur…) */
  const suggestAll = () => setDraft({ ...draft, values: draft.values.map((v) => (v.icon ? v : { ...v, icon: suggestIcon(v.label) })) });
  const canSuggest = !isColor && draft.values.some((v) => !v.icon && suggestIcon(v.label));

  const moveValue = (k: number, dir: -1 | 1) => {
    const j = k + dir;
    if (j < 0 || j >= draft.values.length) return;
    const values = [...draft.values];
    [values[k], values[j]] = [values[j], values[k]];
    setDraft({ ...draft, values });
  };

  const setType = (type: Draft['type']) =>
    setDraft({ ...draft, type, values: type === 'color' ? draft.values.map((v) => ({ ...v, hex: v.hex ?? DEFAULT_HEX })) : draft.values });

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    // Une valeur tapée mais pas encore ajoutée est prise en compte
    const known = new Set(draft.values.map((v) => v.label.trim().toLowerCase()));
    const pending = newValue
      .split(',')
      .map((s) => s.trim())
      .filter((l) => l && !known.has(l.toLowerCase()))
      .map((label) => ({ label, hex: newHex, icon: suggestIcon(label) }));
    const values = [...draft.values, ...pending].filter((v) => v.label.trim());
    if (!draft.name.trim()) {
      setError('Donnez un titre à l’option.');
      return;
    }
    if (!values.length) {
      setError('Ajoutez au moins une valeur.');
      return;
    }
    const payload = {
      name: draft.name.trim(),
      type: draft.type,
      values: values.map((v) => (isColor ? { label: v.label.trim(), hex: v.hex ?? DEFAULT_HEX } : { label: v.label.trim(), ...(v.icon ? { icon: v.icon } : {}) })),
    };
    setSaving(true);
    try {
      if (option) await api.put(`/options/${option.id}`, payload);
      else await api.post('/options', payload);
      onSaved(payload.name, !option);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  const previewValues = draft.values.filter((v) => v.label.trim());
  const selected = preview && previewValues.some((v) => v.label === preview) ? preview : previewValues[0]?.label;

  return (
    <Modal show onHide={onClose} centered scrollable size="lg" dialogClassName="optm-dialog" contentClassName="optm-content">
      <form onSubmit={onSubmit} className="option-modal-form" noValidate>
        {/* En-tête */}
        <div className="optm-head">
          <span className={`optm-head-icon ${isColor ? 'is-color' : ''}`}>
            <i className={`bi ${isColor ? 'bi-palette' : 'bi-ui-radios-grid'}`} />
          </span>
          <div className="optm-head-text">
            <span className="optm-eyebrow">{option ? 'Modifier l’option' : 'Nouvelle option'}</span>
            <h2>{draft.name.trim() || (option ? option.name : 'Sans titre')}</h2>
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

          {/* 1. Titre */}
          <section className="optm-section">
            <label className="optm-label" htmlFor="opt-name">
              <span className="optm-step">1</span> Titre de l’option
            </label>
            <input
              id="opt-name"
              className="optm-input optm-input-lg"
              autoFocus
              placeholder="ex : Couleur, Taille, Finition"
              value={draft.name}
              maxLength={60}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </section>

          {/* 2. Type */}
          <section className="optm-section">
            <div className="optm-label">
              <span className="optm-step">2</span> Affichage sur la fiche produit
            </div>
            <div className="optm-types" role="radiogroup" aria-label="Affichage">
              {TYPES.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="radio"
                  aria-checked={draft.type === t.key}
                  aria-label={t.title}
                  className={`optm-type ${draft.type === t.key ? 'active' : ''}`}
                  onClick={() => setType(t.key)}
                >
                  <span className={`optm-type-icon ${t.key === 'color' ? 'is-color' : ''}`}>
                    <i className={`bi ${t.icon}`} />
                  </span>
                  <span className="optm-type-text">
                    <strong>{t.title}</strong>
                    <small>{t.text}</small>
                  </span>
                  <span className="optm-type-check">
                    <i className="bi bi-check-lg" />
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* 3. Valeurs */}
          <section className="optm-section">
            <div className="optm-label-row">
              <div className="optm-label">
                <span className="optm-step">3</span> Valeurs
                <span className="optm-count">{draft.values.length}</span>
              </div>
              {canSuggest && (
                <button type="button" className="optm-link" onClick={suggestAll}>
                  <i className="bi bi-magic" /> Suggérer les icônes
                </button>
              )}
            </div>

            <div className="optm-add">
              {isColor && (
                <label className="optm-color" title="Choisir la couleur">
                  <input type="color" value={newHex} onChange={(e) => setNewHex(e.target.value)} aria-label="Couleur" />
                  <span style={{ background: newHex }} />
                </label>
              )}
              <input
                className="optm-add-input"
                placeholder={isColor ? 'Nom de la couleur, ex : Rouge' : 'ex : S, M, L, XL'}
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                onKeyDown={onValueKey}
                aria-label="Nouvelle valeur"
              />
              <button type="button" className="optm-add-btn" onClick={addValues} disabled={!newValue.trim()}>
                <i className="bi bi-plus-lg" /> Ajouter
              </button>
            </div>
            <p className="optm-hint">
              <kbd>Entrée</kbd> pour ajouter · virgules pour en saisir plusieurs
              {!isColor && ' · une icône est proposée quand le mot est reconnu'}
            </p>

            {draft.values.length === 0 ? (
              <div className="optm-empty">
                <i className={`bi ${isColor ? 'bi-droplet-half' : 'bi-list-ul'}`} />
                Aucune valeur pour l’instant
              </div>
            ) : (
              <ol className="optm-list">
                {draft.values.map((v, k) => (
                  <li key={k} className="optm-row">
                    <span className="optm-row-num">{k + 1}</span>
                    {isColor ? (
                      <label className="optm-color optm-color-sm" title="Changer la couleur">
                        <input type="color" value={v.hex ?? DEFAULT_HEX} onChange={(e) => setValue(k, { hex: e.target.value })} aria-label={`Couleur de ${v.label}`} />
                        <span style={{ background: v.hex ?? DEFAULT_HEX }} />
                      </label>
                    ) : (
                      <IconPicker size="sm" value={v.icon} suggestion={suggestIcon(v.label)} label={v.label || 'valeur'} onChange={(icon) => setValue(k, { icon })} />
                    )}
                    <input className="optm-row-input" value={v.label} onChange={(e) => setValue(k, { label: e.target.value })} aria-label="Valeur" maxLength={60} />
                    {isColor && <code className="optm-hex">{(v.hex ?? DEFAULT_HEX).toUpperCase()}</code>}
                    <div className="optm-row-actions">
                      <button type="button" onClick={() => moveValue(k, -1)} disabled={k === 0} aria-label="Monter" title="Monter">
                        <i className="bi bi-chevron-up" />
                      </button>
                      <button type="button" onClick={() => moveValue(k, 1)} disabled={k === draft.values.length - 1} aria-label="Descendre" title="Descendre">
                        <i className="bi bi-chevron-down" />
                      </button>
                      <button type="button" className="is-danger" onClick={() => removeValue(k)} aria-label={`Retirer ${v.label}`} title="Retirer">
                        <i className="bi bi-trash3" />
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {/* Aperçu */}
          {previewValues.length > 0 && (
            <section className="optm-preview">
              <div className="optm-preview-title">
                <i className="bi bi-eye" /> Aperçu sur la fiche produit
              </div>
              <div className="fw-semibold mb-2">
                {draft.name.trim() || 'Option'} : <span className="fw-normal text-muted">{selected}</span>
              </div>
              <div className="d-flex flex-wrap gap-2">
                {previewValues.map((v) =>
                  isColor ? (
                    <button
                      key={v.label}
                      type="button"
                      className={`swatch ${selected === v.label ? 'selected' : ''}`}
                      style={{ background: v.hex ?? DEFAULT_HEX }}
                      title={v.label}
                      aria-label={`Aperçu ${v.label}`}
                      onClick={() => setPreview(v.label)}
                    />
                  ) : (
                    <button key={v.label} type="button" className={`option-btn ${selected === v.label ? 'selected' : ''}`} onClick={() => setPreview(v.label)}>
                      {v.icon && <i className={`bi bi-${v.icon} option-btn-icon`} aria-hidden="true" />}
                      {v.label}
                    </button>
                  ),
                )}
              </div>
            </section>
          )}
        </Modal.Body>

        <div className="optm-foot">
          <span className="optm-foot-info">
            <i className="bi bi-cloud-check" /> Enregistrée dans la bibliothèque d’options
          </span>
          <div className="d-flex gap-2">
            <button type="button" className="espace-btn espace-btn-ghost" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="espace-btn espace-btn-primary" disabled={saving}>
              {saving ? <Spinner size="sm" /> : <i className="bi bi-check2" />}
              {option ? 'Enregistrer' : 'Créer l’option'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
