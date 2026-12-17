import { useEffect, useState } from 'react';
import { Button, Form, Overlay, Popover } from 'react-bootstrap';
import { ICON_GROUPS } from '../lib/optionIcons';

interface Props {
  value?: string;
  onChange: (icon: string | undefined) => void;
  /** Icône suggérée d'après le libellé, mise en avant en haut de la grille */
  suggestion?: string;
  size?: 'sm';
  label?: string;
  /** Groupes d'icônes proposés (par défaut : icônes des options) */
  groups?: typeof ICON_GROUPS;
  className?: string;
}

/** Bouton qui ouvre une grille d'icônes (Bootstrap Icons) pour une valeur d'option */
export default function IconPicker({ value, onChange, suggestion, size, label = 'Icône', groups: source = ICON_GROUPS, className = '' }: Props) {
  const [target, setTarget] = useState<HTMLButtonElement | null>(null);
  const [show, setShow] = useState(false);
  const [q, setQ] = useState('');

  // Échap ferme seulement la grille, pas la fenêtre modale qui la contient
  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      e.preventDefault();
      setShow(false);
      target?.focus();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [show, target]);

  const pick = (icon: string | undefined) => {
    onChange(icon);
    setShow(false);
    setQ('');
  };

  const term = q.trim().toLowerCase();
  const groups = source.map((g) => ({
    ...g,
    icons: term ? g.icons.filter((i) => i.label.toLowerCase().includes(term) || i.name.includes(term)) : g.icons,
  })).filter((g) => g.icons.length);

  return (
    <>
      <Button
        ref={setTarget}
        size={size}
        variant="outline-secondary"
        className={`icon-picker-btn ${className}`}
        onClick={() => setShow((s) => !s)}
        aria-label={value ? `${label} : ${value}` : `Choisir une icône (${label})`}
        title={value ? 'Changer l’icône' : 'Choisir une icône'}
      >
        {value ? <i className={`bi bi-${value}`} /> : <i className="bi bi-plus-square-dotted text-muted" />}
      </Button>
      <Overlay
        target={target}
        show={show}
        placement="auto-start"
        flip
        transition={false}
        rootClose
        onHide={() => setShow(false)}
        container={(target?.closest('.modal') as HTMLElement | null) ?? undefined}
      >
        <Popover className="icon-picker-pop">
          <Popover.Body>
            <Form.Control size="sm" placeholder="Rechercher (ex : bois, cœur…)" value={q} onChange={(e) => setQ(e.target.value)} className="mb-2" autoFocus />
            {suggestion && !term && suggestion !== value && (
              <button type="button" className="icon-picker-suggest" onClick={() => pick(suggestion)}>
                <i className={`bi bi-${suggestion}`} /> Suggestion pour « {label} »
              </button>
            )}
            <div className="icon-picker-scroll">
              {groups.map((g) => (
                <div key={g.title} className="mb-2">
                  <div className="icon-picker-group">{g.title}</div>
                  <div className="icon-picker-grid">
                    {g.icons.map((i) => (
                      <button
                        key={i.name}
                        type="button"
                        className={`icon-picker-cell${value === i.name ? ' selected' : ''}`}
                        title={i.label}
                        aria-label={i.label}
                        onClick={() => pick(i.name)}
                      >
                        <i className={`bi bi-${i.name}`} />
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {!groups.length && <div className="small text-muted py-2">Aucune icône trouvée.</div>}
            </div>
            {value && (
              <Button size="sm" variant="link" className="p-0 text-danger" onClick={() => pick(undefined)}>
                Sans icône
              </Button>
            )}
          </Popover.Body>
        </Popover>
      </Overlay>
    </>
  );
}
