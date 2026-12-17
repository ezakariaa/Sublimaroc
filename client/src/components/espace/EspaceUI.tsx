import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

/* ------------------------------------------------------------------ */
/* Avatar : photo (Google) ou initiales                                */
/* ------------------------------------------------------------------ */

export function initials(name?: string, email?: string) {
  const source = (name || email || '?').trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase();
}

export function Avatar({ name, email, photo }: { name?: string; email?: string; photo?: string }) {
  return photo ? (
    <span className="espace-avatar has-photo">
      <img src={photo} alt={name || email} referrerPolicy="no-referrer" />
    </span>
  ) : (
    <span className="espace-avatar">{initials(name, email)}</span>
  );
}

/* ------------------------------------------------------------------ */
/* Badge du rôle : doré avec une médaille pour l'administrateur        */
/* ------------------------------------------------------------------ */

export function RoleBadge({ admin }: { admin: boolean }) {
  return admin ? (
    <span className="espace-role-badge is-admin">
      <i className="bi bi-award-fill" />
      Administrateur
    </span>
  ) : (
    <span className="espace-role-badge">Client</span>
  );
}

/* ------------------------------------------------------------------ */
/* Carte raccourci (bandeau coloré selon la catégorie)                 */
/* ------------------------------------------------------------------ */

export type Category = 'shop' | 'print' | 'catalog' | 'finance' | 'admin';

export const CATEGORIES: Record<Category, { title: string; icon: string }> = {
  shop: { title: 'Boutique', icon: 'bi-bag' },
  print: { title: 'Impression 3D & devis', icon: 'bi-box' },
  catalog: { title: 'Catalogue', icon: 'bi-box-seam' },
  finance: { title: 'Ventes, achats & statistiques', icon: 'bi-graph-up-arrow' },
  admin: { title: 'Administration', icon: 'bi-gear' },
};

export interface Shortcut {
  icon: string;
  title: string;
  text: string;
  cat?: Category;
  badge?: string;
  to?: string;
  onClick?: () => void;
}

export function ShortcutCard({ item }: { item: Shortcut }) {
  const content = (
    <>
      <div className="espace-shortcut-head">
        <span className="espace-shortcut-icon">
          <i className={`bi ${item.icon}`} />
        </span>
        <span className="espace-shortcut-heading">
          <span className="espace-shortcut-title">{item.title}</span>
          {item.badge && <span className="espace-pill">{item.badge}</span>}
        </span>
        <i className="bi bi-arrow-right espace-shortcut-go" aria-hidden="true" />
      </div>
      <p className="espace-shortcut-text">{item.text}</p>
    </>
  );
  const cls = `espace-shortcut${item.cat ? ` cat-${item.cat}` : ''}`;
  if (item.to)
    return (
      <Link to={item.to} className={cls}>
        {content}
      </Link>
    );
  return (
    <button type="button" className={cls} onClick={item.onClick}>
      {content}
    </button>
  );
}

/** Groupe de cartes avec son titre coloré */
export function ShortcutGroup({ cat, items }: { cat: Category; items: Shortcut[] }) {
  if (!items.length) return null;
  return (
    <section className={`cat-${cat}`}>
      <h2 className="espace-section-title espace-group-title">
        <span className="espace-group-icon">
          <i className={`bi ${CATEGORIES[cat].icon}`} />
        </span>
        {CATEGORIES[cat].title}
      </h2>
      <div className="espace-shortcuts">
        {items.map((s) => (
          <ShortcutCard key={s.title} item={{ ...s, cat }} />
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Cadre d'une sous-page de l'espace (retour + titre)                  */
/* ------------------------------------------------------------------ */

interface PageProps {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  backLabel?: string;
  backTo?: string;
  children: ReactNode;
}

export function EspacePage({ title, subtitle, actions, backLabel = 'Mon espace', backTo = '/espace', children }: PageProps) {
  return (
    <div className="espace">
      <div className="espace-container">
        <Link to={backTo} className="espace-back">
          <i className="bi bi-arrow-left" /> {backLabel}
        </Link>
        <div className="espace-head">
          <div>
            <h1>{title}</h1>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {actions && <div className="espace-head-actions">{actions}</div>}
        </div>
        {children}
      </div>
    </div>
  );
}
