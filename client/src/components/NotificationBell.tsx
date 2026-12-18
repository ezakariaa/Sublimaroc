import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../lib/notifications';

function ago(iso: string) {
  if (!iso) return '';
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (min < 1) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24);
  if (d < 7) return `il y a ${d} j`;
  return new Date(iso).toLocaleDateString('fr-MA', { day: 'numeric', month: 'short' });
}

/** Cloche de l'en-tête : notifications du client ou de l'administrateur */
export default function NotificationBell({ onNavigate }: { onNavigate?: () => void }) {
  const { user } = useAuth();
  const { items, unreadIds, unreadCount, loading, markAllRead } = useNotifications(user);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // Fermeture au clic à l'extérieur ou avec Échap
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // À la fermeture du panneau, tout ce qui a été affiché devient « lu »
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) markAllRead();
    wasOpen.current = open;
  }, [open, markAllRead]);

  const go = () => {
    setOpen(false);
    onNavigate?.();
  };

  return (
    <div className="notif" ref={box}>
      <button
        type="button"
        className={`icon-btn notif-btn${unreadCount ? ' has-unread' : ''}`}
        onClick={() => setOpen((o) => !o)}
        title="Notifications"
        aria-label={unreadCount ? `Notifications : ${unreadCount} non lue(s)` : 'Notifications'}
        aria-expanded={open}
      >
        <i className={`bi ${unreadCount ? 'bi-bell-fill' : 'bi-bell'}`} />
        {unreadCount > 0 && <span className="notif-count">{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>

      {open && (
        <div className="notif-panel" role="dialog" aria-label="Notifications">
          <div className="notif-head">
            <div>
              <strong>Notifications</strong>
              <small>
                {!user
                  ? 'Suivez vos commandes en temps réel'
                  : unreadCount
                    ? `${unreadCount} nouvelle${unreadCount > 1 ? 's' : ''}`
                    : 'Vous êtes à jour'}
              </small>
            </div>
            {user && unreadCount > 0 && (
              <button type="button" className="notif-readall" onClick={markAllRead}>
                <i className="bi bi-check2-all" /> Tout lire
              </button>
            )}
          </div>

          {!user ? (
            <div className="notif-empty">
              <span className="notif-empty-icon">
                <i className="bi bi-bell" />
              </span>
              <p>Connectez-vous pour être averti de l'avancement de vos commandes et de vos devis.</p>
              <Link to="/connexion" className="btn btn-primary btn-sm rounded-pill px-3" onClick={go}>
                Se connecter
              </Link>
            </div>
          ) : items.length === 0 ? (
            <div className="notif-empty">
              <span className="notif-empty-icon">
                <i className={`bi ${loading ? 'bi-hourglass-split' : 'bi-check2-circle'}`} />
              </span>
              <p>{loading ? 'Chargement…' : user.admin ? 'Rien à traiter pour le moment.' : 'Aucune notification récente.'}</p>
            </div>
          ) : (
            <ul className="notif-list">
              {items.map((n) => (
                <li key={n.id}>
                  <Link to={n.to} className={`notif-item${unreadIds.has(n.id) ? ' is-unread' : ''}`} onClick={go}>
                    <span className={`notif-icon tone-${n.tone}`}>
                      <i className={`bi bi-${n.icon}`} />
                    </span>
                    <span className="notif-body">
                      <strong>{n.title}</strong>
                      {n.text && <span>{n.text}</span>}
                      {n.at && <small>{ago(n.at)}</small>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {user && (
            <Link to={user.admin ? '/espace' : '/espace/commandes'} className="notif-foot" onClick={go}>
              {user.admin ? 'Ouvrir l’espace admin' : 'Voir mes commandes'} <i className="bi bi-arrow-right" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
