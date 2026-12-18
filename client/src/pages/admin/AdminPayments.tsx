import { useState } from 'react';
import { Alert, Spinner } from 'react-bootstrap';
import { api } from '../../lib/api';
import { useFetch } from '../../lib/hooks';
import { DEFAULT_PAYMENT_METHODS, PAYMENT_KINDS } from '../../lib/payment';
import type { PaymentMethod } from '../../lib/types';
import PaymentFormModal from './PaymentFormModal';

/** Modes de paiement proposés à la commande (collection `paymentMethods`) */
export default function AdminPayments() {
  const { data, loading, error: loadError, reload } = useFetch<PaymentMethod[]>('/payment-methods?all=1');
  // undefined : fenêtre fermée ; null : nouveau mode
  const [editing, setEditing] = useState<PaymentMethod | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const all = data ?? [];
  const active = all.filter((m) => m.active);
  const nextOrder = all.length ? Math.max(...all.map((m) => m.order ?? 0)) + 1 : 0;

  const run = async (id: string, action: () => Promise<unknown>, message?: string) => {
    setBusy(id);
    setError(null);
    try {
      await action();
      if (message) setNotice(message);
      reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const toggle = (m: PaymentMethod) =>
    run(
      m.id,
      () => api.patch(`/payment-methods/${m.id}`, { active: !m.active }),
      m.active ? `« ${m.name} » n’est plus proposé aux clients.` : `« ${m.name} » est proposé aux clients.`,
    );

  const remove = (m: PaymentMethod) => {
    if (!window.confirm(`Supprimer définitivement le mode de paiement « ${m.name} » ?\nLes commandes déjà passées gardent leur mode de paiement.`)) return;
    run(m.id, () => api.del(`/payment-methods/${m.id}`), `Mode de paiement « ${m.name} » supprimé.`);
  };

  /** Échange la position de deux modes voisins */
  const move = (index: number, delta: -1 | 1) => {
    const a = all[index];
    const b = all[index + delta];
    if (!a || !b) return;
    run(
      a.id,
      () =>
        Promise.all([
          api.patch(`/payment-methods/${a.id}`, { order: index + delta }),
          api.patch(`/payment-methods/${b.id}`, { order: index }),
          // remet à plat les positions des autres
          ...all
            .map((m, i) => ({ m, i }))
            .filter(({ m, i }) => m !== a && m !== b && m.order !== i)
            .map(({ m, i }) => api.patch(`/payment-methods/${m.id}`, { order: i })),
        ]),
    );
  };

  const createDefaults = () =>
    run(
      'defaults',
      () =>
        Promise.all(
          DEFAULT_PAYMENT_METHODS.map((m) =>
            api.post('/payment-methods', {
              name: m.name,
              description: m.description,
              kind: m.kind,
              icon: m.icon,
              instructions: m.instructions,
              active: true,
              order: m.order,
            }),
          ),
        ),
      'Les deux modes actuels ont été créés : vous pouvez maintenant les modifier.',
    );

  return (
    <div className="opt-page">
      <header className="opt-head">
        <div>
          <span className="opt-eyebrow pay-eyebrow">
            <i className="bi bi-wallet2" /> Paiement
          </span>
          <h1>Modes de paiement</h1>
          <p>Les moyens de paiement proposés au client à la commande, avec les indications (RIB, compte…) qu’il reçoit ensuite.</p>
        </div>
        <div className="opt-head-actions">
          <button type="button" className="espace-btn espace-btn-primary" onClick={() => setEditing(null)}>
            <i className="bi bi-plus-lg" />
            Nouveau mode de paiement
          </button>
        </div>
      </header>

      <div className="opt-summary pay-summary">
        {[
          { tone: 'blue', icon: 'bi-wallet2', value: all.length, label: 'Modes de paiement' },
          { tone: 'green', icon: 'bi-check2-circle', value: active.length, label: 'Proposés aux clients' },
          { tone: 'amber', icon: 'bi-cash-coin', value: active.filter((m) => m.kind === 'cod').length, label: 'À la livraison' },
        ].map((t) => (
          <div key={t.label} className={`opt-tile tone-${t.tone}`}>
            <span className="opt-tile-icon">
              <i className={`bi ${t.icon}`} />
            </span>
            <div>
              <div className="opt-tile-value">{loading ? '…' : t.value}</div>
              <div className="opt-tile-label">{t.label}</div>
            </div>
          </div>
        ))}
      </div>

      {(error || loadError) && <Alert variant="danger">{error ?? loadError}</Alert>}
      {notice && (
        <Alert variant="success" dismissible onClose={() => setNotice(null)}>
          <i className="bi bi-check-circle me-2" />
          {notice}
        </Alert>
      )}

      {!loading && (
        <div className="bn-info">
          <i className="bi bi-info-circle" />
          {active.length === 0
            ? 'Aucun mode actif : la commande propose « Paiement à la livraison » et « Virement bancaire », comme avant.'
            : 'À la commande, le client choisit parmi les modes proposés, dans l’ordre ci-dessous. Le premier est présélectionné.'}
        </div>
      )}

      {loading ? (
        <div className="text-center py-5">
          <Spinner />
        </div>
      ) : all.length === 0 ? (
        <div className="pay-empty">
          <span className="pay-empty-icon">
            <i className="bi bi-wallet2" />
          </span>
          <h3>Aucun mode de paiement enregistré</h3>
          <p>Partez des deux modes actuels du site pour les modifier, ou créez le vôtre (Cash Plus, Wafacash, carte…).</p>
          <div className="d-flex gap-2 justify-content-center flex-wrap">
            <button type="button" className="espace-btn espace-btn-primary" disabled={busy === 'defaults'} onClick={createDefaults}>
              {busy === 'defaults' ? <Spinner size="sm" /> : <i className="bi bi-magic" />}
              Partir des modes actuels
            </button>
            <button type="button" className="espace-btn espace-btn-ghost" onClick={() => setEditing(null)}>
              <i className="bi bi-plus-lg" /> Nouveau mode
            </button>
          </div>
        </div>
      ) : (
        <div className="pay-list">
          {all.map((m, i) => (
            <article key={m.id} className={`car-card pay-card${m.active ? '' : ' is-off'}`}>
              <header className="car-card-head">
                <span className={`pay-card-icon kind-${m.kind}`}>
                  <i className={`bi ${m.icon}`} />
                </span>
                <div className="car-card-title">
                  <h3>
                    {m.name}
                    <span className={`car-status${m.active ? ' is-on' : ''}`}>{m.active ? 'Proposé' : 'Désactivé'}</span>
                    <span className={`pay-kind-badge kind-${m.kind}`}>{PAYMENT_KINDS[m.kind].label}</span>
                  </h3>
                  {m.description && <p>{m.description}</p>}
                </div>
                <div className="car-card-actions">
                  <button type="button" className="opt-action" title="Monter" aria-label={`Monter ${m.name}`} disabled={i === 0 || !!busy} onClick={() => move(i, -1)}>
                    <i className="bi bi-arrow-up" />
                  </button>
                  <button
                    type="button"
                    className="opt-action"
                    title="Descendre"
                    aria-label={`Descendre ${m.name}`}
                    disabled={i === all.length - 1 || !!busy}
                    onClick={() => move(i, 1)}
                  >
                    <i className="bi bi-arrow-down" />
                  </button>
                  <button
                    type="button"
                    className={`car-switch${m.active ? ' is-on' : ''}`}
                    role="switch"
                    aria-checked={m.active}
                    title={m.active ? 'Ne plus proposer' : 'Proposer aux clients'}
                    disabled={busy === m.id}
                    onClick={() => toggle(m)}
                  >
                    <span />
                  </button>
                  <button type="button" className="opt-action" title="Modifier" aria-label={`Modifier ${m.name}`} onClick={() => setEditing(m)}>
                    <i className="bi bi-pencil" />
                  </button>
                  <button type="button" className="opt-action is-danger" title="Supprimer" aria-label={`Supprimer ${m.name}`} disabled={busy === m.id} onClick={() => remove(m)}>
                    <i className="bi bi-trash3" />
                  </button>
                </div>
              </header>
              {m.instructions ? (
                <div className="pay-instr">
                  <span>
                    <i className="bi bi-info-circle" /> Instructions données au client
                  </span>
                  <p>{m.instructions}</p>
                </div>
              ) : (
                m.kind !== 'cod' && (
                  <button type="button" className="pay-instr-missing" onClick={() => setEditing(m)}>
                    <i className="bi bi-exclamation-triangle" /> Pas d’instructions : ajoutez votre RIB ou les coordonnées de paiement
                  </button>
                )
              )}
            </article>
          ))}
        </div>
      )}

      {editing !== undefined && (
        <PaymentFormModal
          method={editing}
          nextOrder={nextOrder}
          onClose={() => setEditing(undefined)}
          onSaved={(message) => {
            setEditing(undefined);
            setNotice(message);
            reload();
          }}
        />
      )}
    </div>
  );
}
