import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Spinner } from 'react-bootstrap';
import { api } from '../../lib/api';
import { ORDER_STATUS } from '../../lib/format';
import { useFetch } from '../../lib/hooks';
import { MESSAGE_TITLES, MESSAGE_TRIGGERS, MESSAGE_VARIABLES, previewMessage, sendByWhatsApp } from '../../lib/messages';
import type { CustomerMessage, MessageTemplate, OrderStatus } from '../../lib/types';

interface TemplatesResponse {
  templates: MessageTemplate[];
  autoSend: boolean;
  siteUrl: string;
  defaults: Record<OrderStatus, { enabled: boolean; body: string }>;
}

const STATE = {
  sent: { label: 'Envoyé', icon: 'bi-check2-all', cls: 'is-sent' },
  to_send: { label: 'À envoyer', icon: 'bi-send', cls: 'is-todo' },
  failed: { label: 'Échec', icon: 'bi-exclamation-triangle', cls: 'is-failed' },
} as const;

const when = (iso: string) =>
  `${new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} à ${new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;

/** Messages envoyés aux clients à chaque étape de la commande : modèles et historique */
export default function AdminMessages() {
  const tpl = useFetch<TemplatesResponse>('/messages/templates');
  const log = useFetch<CustomerMessage[]>('/messages');
  const [tab, setTab] = useState<'modeles' | 'historique'>('modeles');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'to_send' | 'sent'>('all');
  const [q, setQ] = useState('');

  const messages = log.data ?? [];
  const toSend = messages.filter((m) => m.state !== 'sent').length;
  const term = q.trim().toLowerCase();
  const rows = messages.filter(
    (m) =>
      (filter === 'all' || (filter === 'sent' ? m.state === 'sent' : m.state !== 'sent')) &&
      (!term || [m.orderNumber, m.customerName, m.phone, m.body].join(' ').toLowerCase().includes(term)),
  );
  const active = (tpl.data?.templates ?? []).filter((t) => t.enabled).length;

  const send = async (m: CustomerMessage) => {
    setError(null);
    try {
      await sendByWhatsApp(m);
      setNotice(`Message de la commande ${m.orderNumber} ouvert dans WhatsApp et marqué comme envoyé.`);
      log.reload();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const remove = async (m: CustomerMessage) => {
    if (!confirm(`Supprimer ce message de l’historique (commande ${m.orderNumber}) ?`)) return;
    await api.del(`/messages/${m.id}`);
    log.reload();
  };

  return (
    <div className="opt-page">
      <header className="opt-head">
        <div>
          <span className="opt-eyebrow msg-eyebrow">
            <i className="bi bi-whatsapp" /> Ventes
          </span>
          <h1>Messages clients</h1>
          <p>Le client reçoit un message sur son numéro à chaque étape de sa commande. Écrivez ici le texte de chaque message.</p>
        </div>
      </header>

      {tpl.data && (
        <div className={`msg-mode ${tpl.data.autoSend ? 'is-auto' : 'is-manual'}`}>
          <span className="msg-mode-icon">
            <i className={`bi ${tpl.data.autoSend ? 'bi-lightning-charge-fill' : 'bi-hand-index-thumb'}`} />
          </span>
          {tpl.data.autoSend ? (
            <div>
              <strong>Envoi automatique actif</strong>
              <p>Les messages partent tout seuls sur WhatsApp (WhatsApp Business API) dès que le statut de la commande change.</p>
            </div>
          ) : (
            <div>
              <strong>Envoi en un clic</strong>
              <p>
                À chaque changement de statut, le message est préparé : un clic l’ouvre dans WhatsApp, déjà rempli, prêt à partir. Pour un envoi 100 % automatique, connectez un compte{' '}
                <em>WhatsApp Business API</em> (Meta) en renseignant <code>WHATSAPP_TOKEN</code> et <code>WHATSAPP_PHONE_ID</code> dans <code>server/.env</code>.
              </p>
            </div>
          )}
        </div>
      )}

      {(error || tpl.error || log.error) && <Alert variant="danger">{error || tpl.error || log.error}</Alert>}
      {notice && (
        <Alert variant="success" dismissible onClose={() => setNotice(null)}>
          <i className="bi bi-check-circle me-2" />
          {notice}
        </Alert>
      )}

      <section className="opt-panel">
        <div className="pur-tabs msg-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'modeles'} className={tab === 'modeles' ? 'active' : ''} onClick={() => setTab('modeles')}>
            <i className="bi bi-pencil-square" /> Modèles
            <span className="opt-filter-count">
              {active}/{tpl.data?.templates.length ?? 6}
            </span>
          </button>
          <button type="button" role="tab" aria-selected={tab === 'historique'} className={tab === 'historique' ? 'active' : ''} onClick={() => setTab('historique')}>
            <i className="bi bi-clock-history" /> Historique
            <span className={`opt-filter-count ${toSend ? 'is-alert' : ''}`}>{toSend ? `${toSend} à envoyer` : messages.length}</span>
          </button>
        </div>

        {tab === 'modeles' ? (
          tpl.loading || !tpl.data ? (
            <div className="opt-empty">
              <Spinner />
            </div>
          ) : (
            <div className="msg-templates">
              <div className="msg-vars-help">
                <i className="bi bi-braces" /> Cliquez sur une variable pour l’insérer : elle sera remplacée par les informations de la commande.
              </div>
              {tpl.data.templates.map((t) => (
                <TemplateCard
                  key={t.status}
                  template={t}
                  defaultBody={tpl.data!.defaults[t.status].body}
                  siteUrl={tpl.data!.siteUrl}
                  onSaved={(msg) => {
                    setNotice(msg);
                    tpl.reload();
                  }}
                  onError={setError}
                />
              ))}
            </div>
          )
        ) : (
          <>
            <div className="opt-toolbar">
              <div className="opt-search">
                <i className="bi bi-search" />
                <input type="search" placeholder="N° de commande, client, téléphone…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un message" />
              </div>
              <div className="opt-filters" role="group" aria-label="Filtrer les messages">
                {(
                  [
                    { key: 'all', label: 'Tous', icon: 'bi-grid', count: messages.length },
                    { key: 'to_send', label: 'À envoyer', icon: 'bi-send', count: toSend },
                    { key: 'sent', label: 'Envoyés', icon: 'bi-check2-all', count: messages.length - toSend },
                  ] as const
                ).map((f) => (
                  <button key={f.key} type="button" className={filter === f.key ? 'active' : ''} onClick={() => setFilter(f.key)} aria-pressed={filter === f.key}>
                    <i className={`bi ${f.icon}`} />
                    {f.label}
                    <span className="opt-filter-count">{f.count}</span>
                  </button>
                ))}
              </div>
            </div>
            {log.loading ? (
              <div className="opt-empty">
                <Spinner />
              </div>
            ) : !rows.length ? (
              <div className="opt-empty">
                <span className="opt-empty-icon">
                  <i className="bi bi-chat-dots" />
                </span>
                <h3>{messages.length ? 'Aucun message trouvé' : 'Aucun message pour l’instant'}</h3>
                <p>{messages.length ? 'Modifiez la recherche ou le filtre.' : 'Un message est créé à chaque nouvelle commande et à chaque changement de statut.'}</p>
              </div>
            ) : (
              <div className="msg-log">
                {rows.map((m) => {
                  const st = STATE[m.state];
                  return (
                    <article key={m.id} className={`msg-item ${st.cls}`}>
                      <div className="msg-item-head">
                        <span className={`ord-status is-${m.status}`}>
                          <i className={`bi bi-${ORDER_STATUS[m.status].icon}`} /> {ORDER_STATUS[m.status].label}
                        </span>
                        <strong>{m.orderNumber}</strong>
                        <span className="msg-item-to">
                          <i className="bi bi-person" /> {m.customerName} · +{m.phone}
                        </span>
                        <span className="msg-item-date">{when(m.createdAt)}</span>
                      </div>
                      <p className="msg-item-body">{m.body}</p>
                      <div className="msg-item-foot">
                        <span className={`msg-state ${st.cls}`} title={m.error}>
                          <i className={`bi ${st.icon}`} /> {st.label}
                          {m.state === 'sent' && <small>{m.channel === 'whatsapp-api' ? ' · automatique' : ' · en un clic'}</small>}
                          {m.state === 'failed' && m.error && <small> · {m.error}</small>}
                        </span>
                        <div className="msg-item-actions">
                          {m.state !== 'sent' && (
                            <button type="button" className="msg-send" onClick={() => send(m)}>
                              <i className="bi bi-whatsapp" /> Envoyer sur WhatsApp
                            </button>
                          )}
                          <button type="button" className="opt-action is-danger" onClick={() => remove(m)} title="Supprimer" aria-label={`Supprimer le message de ${m.orderNumber}`}>
                            <i className="bi bi-trash3" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function TemplateCard({
  template,
  defaultBody,
  siteUrl,
  onSaved,
  onError,
}: {
  template: MessageTemplate;
  defaultBody: string;
  siteUrl: string;
  onSaved: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [body, setBody] = useState(template.body);
  const [enabled, setEnabled] = useState(template.enabled);
  const [saving, setSaving] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    setBody(template.body);
    setEnabled(template.enabled);
  }, [template.body, template.enabled]);

  const st = ORDER_STATUS[template.status];
  const dirty = body !== template.body || enabled !== template.enabled;
  const preview = useMemo(() => previewMessage(body, siteUrl), [body, siteUrl]);
  const unknown = [...body.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((k) => !MESSAGE_VARIABLES.some((v) => v.key === k));

  const insert = (key: string) => {
    const el = area.current;
    const token = `{${key}}`;
    if (!el) return setBody((b) => b + token);
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const next = body.slice(0, start) + token + body.slice(end);
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      await api.put(`/messages/templates/${template.status}`, { enabled, body });
      onSaved(`Message « ${MESSAGE_TITLES[template.status]} » enregistré${enabled ? '' : ' (désactivé)'}.`);
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const reset = async () => {
    if (!confirm(`Revenir au texte proposé par défaut pour « ${st.label} » ?`)) return;
    await api.del(`/messages/templates/${template.status}`);
    onSaved(`Message « ${st.label} » remis par défaut.`);
  };

  return (
    <article className={`msg-card ${enabled ? '' : 'is-off'}`}>
      <header className="msg-card-head">
        <span className={`msg-card-icon is-${template.status}`}>
          <i className={`bi bi-${st.icon}`} />
        </span>
        <div className="msg-card-title">
          <strong>{MESSAGE_TITLES[template.status]}</strong>
          <span>{MESSAGE_TRIGGERS[template.status]}</span>
        </div>
        <button type="button" className={`cat-status ${enabled ? 'is-on' : ''}`} role="switch" aria-checked={enabled} onClick={() => setEnabled(!enabled)}>
          <span className="cat-switch" />
          {enabled ? 'Envoi activé' : 'Désactivé'}
        </button>
      </header>
      <div className="msg-card-body">
        <div className="msg-editor">
          <textarea
            ref={area}
            className="optm-input"
            rows={6}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={1000}
            aria-label={`Message « ${st.label} »`}
            placeholder="Écrivez le message envoyé au client…"
          />
          <div className="msg-vars">
            {MESSAGE_VARIABLES.map((v) => (
              <button key={v.key} type="button" onClick={() => insert(v.key)} title={`Exemple : ${v.sample}`}>
                {`{${v.key}}`} <span>{v.label}</span>
              </button>
            ))}
          </div>
          {unknown.length > 0 && (
            <div className="msg-warn">
              <i className="bi bi-exclamation-triangle" /> Variable inconnue : {unknown.map((k) => `{${k}}`).join(', ')}. Elle sera envoyée telle quelle.
            </div>
          )}
        </div>
        <div className="msg-preview" aria-label="Aperçu du message">
          <span className="msg-preview-label">
            <i className="bi bi-phone" /> Aperçu chez le client
          </span>
          <div className="msg-phone">
            <div className="msg-bubble">
              {preview || <em>Message vide</em>}
              <small>
                {new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} <i className="bi bi-check2-all" />
              </small>
            </div>
          </div>
        </div>
      </div>
      <footer className="msg-card-foot">
        <span className="msg-count">{body.length}/1000</span>
        {!template.isDefault && body !== defaultBody && (
          <button type="button" className="espace-btn espace-btn-ghost" onClick={reset}>
            <i className="bi bi-arrow-counterclockwise" /> Texte par défaut
          </button>
        )}
        <button type="button" className="espace-btn espace-btn-primary" onClick={save} disabled={!dirty || saving}>
          {saving ? <Spinner size="sm" /> : <i className="bi bi-check2" />}
          {dirty ? 'Enregistrer' : 'Enregistré'}
        </button>
      </footer>
    </article>
  );
}
