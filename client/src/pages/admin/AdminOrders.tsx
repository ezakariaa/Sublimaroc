import { useMemo, useState } from "react";
import { Alert, Modal, Spinner } from "react-bootstrap";
import { api, fileUrl, openStoredFile } from "../../lib/api";
import { useFetch } from "../../lib/hooks";
import {
  formatPrice,
  ORDER_FLOW,
  ORDER_STATUS,
  whatsappLink,
} from "../../lib/format";
import { MESSAGE_TITLES, sendByWhatsApp } from "../../lib/messages";
import { InvoicePreview } from "../../components/InvoicePreview";
import type { CustomerMessage, Order, OrderStatus } from "../../lib/types";

type Filter = OrderStatus | "all" | "active";

const GROUP_TONES = ["magenta", "cyan", "violet", "green", "amber"] as const;
const IN_PROGRESS: OrderStatus[] = ["confirmed", "in_production", "shipped"];
/** Libellé du bouton « étape suivante » */
const NEXT_ACTION: Partial<Record<OrderStatus, string>> = {
  pending: "Confirmer",
  confirmed: "Lancer la production",
  in_production: "Marquer expédiée",
  shipped: "Marquer livrée",
};

const nextStatus = (s: OrderStatus): OrderStatus | null => {
  const i = ORDER_FLOW.indexOf(s);
  return i >= 0 && i < ORDER_FLOW.length - 1 ? ORDER_FLOW[i + 1] : null;
};
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
const phoneIntl = (phone: string) =>
  phone.replace(/\s/g, "").replace(/^\+/, "").replace(/^0/, "212");
const time = (iso: string) =>
  new Date(iso).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
const dayKey = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const dayLabel = (key: string) => {
  const today = dayKey(new Date().toISOString());
  const yesterday = dayKey(new Date(Date.now() - 86_400_000).toISOString());
  if (key === today) return "Aujourd’hui";
  if (key === yesterday) return "Hier";
  const label = new Date(`${key}T12:00:00`).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
};
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/** Gestion des commandes : suivi, changement de statut, contact client */
export default function AdminOrders() {
  const { data, loading, error, reload } = useFetch<Order[]>("/orders");
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Order | null>(null);
  const [invoice, setInvoice] = useState<Order | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  /** message préparé pour le client, à envoyer en un clic */
  const [pendingMsg, setPendingMsg] = useState<CustomerMessage | null>(null);

  /** Annonce le résultat d'un changement de statut et du message au client */
  const afterStatus = (text: string, message: CustomerMessage | null) => {
    if (message?.state === "sent") {
      setNotice(`${text} Message WhatsApp envoyé automatiquement au client.`);
      setPendingMsg(null);
    } else {
      setNotice(message ? `${text} Le message au client est prêt.` : text);
      setPendingMsg(message);
    }
  };
  const sendPending = async () => {
    if (!pendingMsg) return;
    try {
      await sendByWhatsApp(pendingMsg);
      setNotice(
        `Message de la commande ${pendingMsg.orderNumber} ouvert dans WhatsApp.`,
      );
      setPendingMsg(null);
    } catch (e) {
      setActionError((e as Error).message);
    }
  };

  const orders = useMemo(
    () =>
      [...(data ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [data],
  );

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length, active: 0 };
    for (const s of Object.keys(ORDER_STATUS)) c[s] = 0;
    for (const o of orders) {
      c[o.status] += 1;
      if (IN_PROGRESS.includes(o.status)) c.active += 1;
    }
    return c;
  }, [orders]);
  const revenue = orders
    .filter((o) => o.status !== "cancelled")
    .reduce((s, o) => s + o.total, 0);
  const monthKey = new Date().toISOString().slice(0, 7);
  const revenueMonth = orders
    .filter((o) => o.status !== "cancelled" && o.createdAt.startsWith(monthKey))
    .reduce((s, o) => s + o.total, 0);

  const term = q.trim().toLowerCase();
  const rows = orders.filter(
    (o) =>
      (filter === "all" ||
        (filter === "active"
          ? IN_PROGRESS.includes(o.status)
          : o.status === filter)) &&
      (!term ||
        [
          o.number,
          o.customer.name,
          o.customer.phone,
          o.customer.city,
          ...o.items.map((i) => i.name),
        ]
          .join(" ")
          .toLowerCase()
          .includes(term)),
  );

  const groups = useMemo(() => {
    const map = new Map<string, Order[]>();
    for (const o of rows) {
      const k = dayKey(o.createdAt);
      map.set(k, [...(map.get(k) ?? []), o]);
    }
    return [...map.entries()].map(([key, list], i) => ({
      key,
      list,
      tone: GROUP_TONES[i % GROUP_TONES.length],
      total: list
        .filter((o) => o.status !== "cancelled")
        .reduce((s, o) => s + o.total, 0),
    }));
  }, [rows]);

  const toggle = (k: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });

  const advance = async (o: Order) => {
    const next = nextStatus(o.status);
    if (!next) return;
    setBusy(o.id);
    setActionError(null);
    try {
      const res = await api.patch<{ message: CustomerMessage | null }>(
        `/orders/${o.id}/status`,
        { status: next },
      );
      afterStatus(
        `Commande ${o.number} : ${ORDER_STATUS[next].label.toLowerCase()}.`,
        res.message,
      );
      reload();
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const FILTERS: { key: Filter; label: string; icon: string }[] = [
    { key: "all", label: "Toutes", icon: "bi-grid" },
    { key: "pending", label: "À traiter", icon: "bi-hourglass-split" },
    { key: "active", label: "En cours", icon: "bi-arrow-repeat" },
    { key: "delivered", label: "Livrées", icon: "bi-box-seam" },
    { key: "cancelled", label: "Annulées", icon: "bi-x-circle" },
  ];

  return (
    <div className="opt-page">
      <header className="opt-head">
        <div>
          <span className="opt-eyebrow ord-eyebrow">
            <i className="bi bi-bag-check" /> Ventes
          </span>
          <h1>Commandes</h1>
          <p>
            Suivez chaque commande de la confirmation à la livraison, et
            contactez vos clients en un clic.
          </p>
        </div>
      </header>

      <div className="opt-summary">
        {[
          {
            tone: "amber",
            icon: "bi-hourglass-split",
            value: counts.pending,
            label: "À traiter",
          },
          {
            tone: "blue",
            icon: "bi-arrow-repeat",
            value: counts.active,
            label: "En cours (confirmées → expédiées)",
          },
          {
            tone: "green",
            icon: "bi-box-seam",
            value: counts.delivered,
            label: "Livrées",
          },
          {
            tone: "magenta",
            icon: "bi-cash-coin",
            value: formatPrice(revenueMonth),
            label: `Ce mois · ${formatPrice(revenue)} au total`,
          },
        ].map((t) => (
          <div key={t.label} className={`opt-tile tone-${t.tone}`}>
            <span className="opt-tile-icon">
              <i className={`bi ${t.icon}`} />
            </span>
            <div>
              <div className="opt-tile-value">{loading ? "…" : t.value}</div>
              <div className="opt-tile-label">{t.label}</div>
            </div>
          </div>
        ))}
      </div>

      {(error || actionError) && (
        <Alert variant="danger">{error || actionError}</Alert>
      )}
      {notice && (
        <Alert
          variant="success"
          dismissible
          onClose={() => {
            setNotice(null);
            setPendingMsg(null);
          }}
          className="ord-notice"
        >
          <span>
            <i className="bi bi-check-circle me-2" />
            {notice}
          </span>
          {pendingMsg && (
            <button type="button" className="msg-send" onClick={sendPending}>
              <i className="bi bi-whatsapp" /> Envoyer le message à{" "}
              {pendingMsg.customerName.split(" ")[0]}
            </button>
          )}
        </Alert>
      )}

      <section className="opt-panel">
        <div className="opt-toolbar">
          <div className="opt-search">
            <i className="bi bi-search" />
            <input
              type="search"
              placeholder="N°, client, téléphone, ville, produit…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Rechercher une commande"
            />
          </div>
          <div
            className="opt-filters"
            role="group"
            aria-label="Filtrer par statut"
          >
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                className={filter === f.key ? "active" : ""}
                onClick={() => setFilter(f.key)}
                aria-pressed={filter === f.key}
              >
                <i className={`bi ${f.icon}`} />
                {f.label}
                <span className="opt-filter-count">{counts[f.key]}</span>
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="opt-empty">
            <Spinner />
          </div>
        ) : !orders.length ? (
          <div className="opt-empty">
            <span className="opt-empty-icon">
              <i className="bi bi-bag" />
            </span>
            <h3>Aucune commande pour l’instant</h3>
            <p>Les commandes passées sur la boutique apparaîtront ici.</p>
          </div>
        ) : !rows.length ? (
          <div className="opt-empty">
            <span className="opt-empty-icon">
              <i className="bi bi-search" />
            </span>
            <h3>Aucune commande trouvée</h3>
            <p>Modifiez la recherche ou le filtre de statut.</p>
          </div>
        ) : (
          <div className="prod-groups">
            {groups.map((g) => {
              const isOpen = !collapsed.has(g.key);
              return (
                <section
                  key={g.key}
                  className={`prod-group tone-${g.tone} ${isOpen ? "" : "is-collapsed"}`}
                >
                  <button
                    type="button"
                    className="prod-group-tab"
                    onClick={() => toggle(g.key)}
                    aria-expanded={isOpen}
                  >
                    <span className="prod-group-icon">
                      <i className="bi bi-calendar3" />
                    </span>
                    <span className="prod-group-name">{dayLabel(g.key)}</span>
                    <span className="prod-group-count">
                      {plural(g.list.length, "commande")} ·{" "}
                      {formatPrice(g.total)}
                    </span>
                    <i className="bi bi-chevron-down prod-group-chevron" />
                  </button>
                  {isOpen && (
                    <div className="prod-group-card">
                      <table className="opt-table ord-table">
                        <colgroup>
                          <col className="ord-col-order" />
                          <col className="ord-col-client" />
                          <col className="ord-col-items" />
                          <col className="ord-col-total" />
                          <col className="ord-col-status" />
                          <col className="ord-col-actions" />
                        </colgroup>
                        <thead className="visually-hidden">
                          <tr>
                            <th>Commande</th>
                            <th>Client</th>
                            <th>Articles</th>
                            <th>Total</th>
                            <th>Statut</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {g.list.map((o) => {
                            const st = ORDER_STATUS[o.status];
                            const next = nextStatus(o.status);
                            const step = ORDER_FLOW.indexOf(o.status);
                            const qty = o.items.reduce((s, i) => s + i.qty, 0);
                            const custom = o.items.some(
                              (i) => i.customText || i.customImageUrl,
                            );
                            return (
                              <tr key={o.id} className={`is-${o.status}`}>
                                <td data-label="Commande">
                                  <button
                                    type="button"
                                    className="ord-number"
                                    onClick={() => setSelected(o)}
                                  >
                                    {o.number}
                                  </button>
                                  <span className="ord-time">
                                    <i className="bi bi-clock" />{" "}
                                    {time(o.createdAt)}
                                  </span>
                                </td>
                                <td data-label="Client">
                                  <div className="ord-client">
                                    <span className="ord-avatar">
                                      {initials(o.customer.name)}
                                    </span>
                                    <div className="min-w-0">
                                      <strong>{o.customer.name}</strong>
                                      <span>
                                        <i className="bi bi-geo-alt" />{" "}
                                        {o.customer.city} · {o.customer.phone}
                                      </span>
                                    </div>
                                  </div>
                                </td>
                                <td data-label="Articles">
                                  <div className="ord-items">
                                    <div className="ord-thumbs">
                                      {o.items
                                        .slice(0, o.items.length > 3 ? 2 : 3)
                                        .map((i, k) => (
                                          <span key={k} className="ord-thumb">
                                            {i.image ? (
                                              <img
                                                src={fileUrl(i.image)}
                                                alt=""
                                              />
                                            ) : (
                                              <i className="bi bi-image" />
                                            )}
                                          </span>
                                        ))}
                                      {o.items.length > 3 && (
                                        <span className="ord-thumb is-more">
                                          +{o.items.length - 2}
                                        </span>
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <span
                                        className="ord-items-names"
                                        title={o.items
                                          .map((i) => `${i.name} × ${i.qty}`)
                                          .join("\n")}
                                      >
                                        {o.items
                                          .map((i) => `${i.name} ×${i.qty}`)
                                          .join(", ")}
                                      </span>
                                      <span className="ord-items-meta">
                                        {plural(o.items.length, "produit")} ·{" "}
                                        {qty.toLocaleString("fr-FR")} pcs
                                        {custom && (
                                          <span
                                            className="ord-custom"
                                            title="Texte ou fichier du client à imprimer"
                                          >
                                            <i className="bi bi-brush" />
                                          </span>
                                        )}
                                      </span>
                                    </div>
                                  </div>
                                </td>
                                <td data-label="Total">
                                  <strong className="ord-total">
                                    {formatPrice(o.total)}
                                  </strong>
                                  <span className="ord-pay">
                                    <i
                                      className={`bi ${o.paymentMethod === "cod" ? "bi-cash" : "bi-bank"}`}
                                    />{" "}
                                    {o.paymentMethod === "cod"
                                      ? "À la livraison"
                                      : "Virement"}
                                  </span>
                                </td>
                                <td data-label="Statut">
                                  <span className={`ord-status is-${o.status}`}>
                                    <i className={`bi bi-${st.icon}`} />{" "}
                                    {st.label}
                                  </span>
                                  {o.status !== "cancelled" && (
                                    <span
                                      className="ord-steps"
                                      aria-label={`Étape ${step + 1} sur ${ORDER_FLOW.length}`}
                                    >
                                      {ORDER_FLOW.map((s, k) => (
                                        <i
                                          key={s}
                                          className={k <= step ? "done" : ""}
                                          title={ORDER_STATUS[s].label}
                                        />
                                      ))}
                                    </span>
                                  )}
                                </td>
                                <td className="opt-actions ord-actions">
                                  {next && (
                                    <button
                                      type="button"
                                      className="ord-next"
                                      onClick={() => advance(o)}
                                      disabled={busy === o.id}
                                      title={`${NEXT_ACTION[o.status]} (passer à « ${ORDER_STATUS[next].label} »)`}
                                      aria-label={`${NEXT_ACTION[o.status]} la commande ${o.number}`}
                                    >
                                      {busy === o.id ? (
                                        <Spinner size="sm" />
                                      ) : (
                                        <i
                                          className={`bi bi-${ORDER_STATUS[next].icon}`}
                                        />
                                      )}
                                    </button>
                                  )}
                                  <a
                                    className="opt-action ord-wa"
                                    href={whatsappLink(
                                      phoneIntl(o.customer.phone),
                                      `Bonjour ${o.customer.name}, SubliMaroc vous contacte au sujet de votre commande ${o.number}.`,
                                    )}
                                    target="_blank"
                                    rel="noreferrer"
                                    title="Écrire sur WhatsApp"
                                    aria-label={`WhatsApp ${o.customer.name}`}
                                  >
                                    <i className="bi bi-whatsapp" />
                                  </a>
                                  <button
                                    type="button"
                                    className="opt-action ord-invoice"
                                    onClick={() => setInvoice(o)}
                                    title="Aperçu de la facture"
                                    aria-label={`Facture de la commande ${o.number}`}
                                  >
                                    <i className="bi bi-file-earmark-pdf" />
                                  </button>
                                  <button
                                    type="button"
                                    className="opt-action"
                                    onClick={() => setSelected(o)}
                                    title="Détail"
                                    aria-label={`Détail de la commande ${o.number}`}
                                  >
                                    <i className="bi bi-eye" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}

        {!loading && orders.length > 0 && (
          <div className="opt-footer">
            <span>
              {plural(rows.length, "commande")} affichée
              {rows.length > 1 ? "s" : ""}
            </span>
            <span>
              <i className="bi bi-lightning-charge" /> Le bouton coloré fait
              passer la commande à l’étape suivante.
            </span>
          </div>
        )}
      </section>

      {selected && (
        <OrderModal
          order={selected}
          onClose={() => setSelected(null)}
          onInvoice={() => setInvoice(selected)}
          onUpdated={(text, message) => {
            setSelected(null);
            afterStatus(text, message);
            reload();
          }}
        />
      )}
      <InvoicePreview order={invoice} onHide={() => setInvoice(null)} />
    </div>
  );
}

function OrderModal({
  order,
  onClose,
  onInvoice,
  onUpdated,
}: {
  order: Order;
  onClose: () => void;
  onInvoice: () => void;
  onUpdated: (text: string, message: CustomerMessage | null) => void;
}) {
  const msgs = useFetch<CustomerMessage[]>(`/messages?orderId=${order.id}`);
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const st = ORDER_STATUS[order.status];
  const created = new Date(order.createdAt);

  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      const res = await api.patch<{ message: CustomerMessage | null }>(
        `/orders/${order.id}/status`,
        { status, note: note.trim() || undefined },
      );
      onUpdated(
        status !== order.status
          ? `Commande ${order.number} : ${ORDER_STATUS[status].label.toLowerCase()}.`
          : `Note ajoutée à la commande ${order.number}.`,
        res.message,
      );
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  };

  return (
    <Modal
      show
      onHide={onClose}
      centered
      scrollable
      size="xl"
      dialogClassName="optm-dialog ord-dialog"
      contentClassName="optm-content"
    >
      <div className="optm-head">
        <span className="optm-head-icon ord-head-icon">
          <i className="bi bi-bag-check" />
        </span>
        <div className="optm-head-text">
          <span className="optm-eyebrow">
            Commande du{" "}
            {created.toLocaleDateString("fr-FR", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}{" "}
            à {time(order.createdAt)}
          </span>
          <h2>
            {order.number}
            <span className={`ord-status is-${order.status}`}>
              <i className={`bi bi-${st.icon}`} /> {st.label}
            </span>
          </h2>
        </div>
        <button
          type="button"
          className="ord-invoice-btn"
          onClick={onInvoice}
          title="Aperçu de la facture PDF"
        >
          <i className="bi bi-file-earmark-pdf" /> Facture
        </button>
        <button
          type="button"
          className="optm-close"
          onClick={onClose}
          aria-label="Fermer"
        >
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
        <div className="ord-detail">
          <div className="ord-detail-main">
            <section className="optm-section">
              <div className="optm-label">
                <i className="bi bi-basket" /> Articles{" "}
                <span className="optm-count">{order.items.length}</span>
              </div>
              <div className="ord-lines">
                {order.items.map((i, k) => (
                  <div key={k} className="ord-line">
                    <span className="ord-line-img">
                      {i.image ? (
                        <img src={fileUrl(i.image)} alt="" />
                      ) : (
                        <i className="bi bi-image" />
                      )}
                    </span>
                    <div className="ord-line-body">
                      <strong>{i.name}</strong>
                      {Object.keys(i.options).length > 0 && (
                        <span className="pur-vchips">
                          {Object.entries(i.options).map(([key, v]) => (
                            <span key={key} className="pur-vchip">
                              {key} : <strong>{v}</strong>
                            </span>
                          ))}
                        </span>
                      )}
                      {i.customText && (
                        <span className="ord-line-text">
                          <i className="bi bi-fonts" /> « {i.customText} »
                        </span>
                      )}
                      {i.customImageUrl && (
                        <a
                          className="ord-line-file"
                          href={fileUrl(i.customImageUrl)}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => {
                            e.preventDefault();
                            void openStoredFile(i.customImageUrl!);
                          }}
                        >
                          <i className="bi bi-paperclip" /> Fichier du client
                        </a>
                      )}
                    </div>
                    <div className="ord-line-price">
                      <span>
                        {i.qty} × {formatPrice(i.unitPrice)}
                      </span>
                      <strong>{formatPrice(i.lineTotal)}</strong>
                    </div>
                  </div>
                ))}
              </div>
              <div className="ord-totals">
                <div>
                  <span>Sous-total</span>
                  <span>{formatPrice(order.subtotal)}</span>
                </div>
                <div>
                  <span>Livraison</span>
                  <span>
                    {order.shipping ? formatPrice(order.shipping) : "Offerte"}
                  </span>
                </div>
                <div className="is-total">
                  <span>Total</span>
                  <strong>{formatPrice(order.total)}</strong>
                </div>
              </div>
            </section>

            <section className="optm-section">
              <div className="optm-label">
                <i className="bi bi-arrow-repeat" /> Changer le statut
              </div>
              <div
                className="ord-flow"
                role="radiogroup"
                aria-label="Nouveau statut"
              >
                {[...ORDER_FLOW, "cancelled" as OrderStatus].map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={status === s}
                    className={`is-${s} ${status === s ? "active" : ""}`}
                    onClick={() => setStatus(s)}
                  >
                    <i className={`bi bi-${ORDER_STATUS[s].icon}`} />
                    {ORDER_STATUS[s].label}
                  </button>
                ))}
              </div>
              <label className="pur-field mt-3">
                <span>
                  Note (facultative, ajoutée à l’historique et à la variable{" "}
                  {"{suivi}"} du message)
                </span>
                <input
                  className="optm-input"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={300}
                  placeholder="Ex : n° de suivi Amana, client injoignable…"
                />
              </label>
            </section>
          </div>

          <aside className="ord-detail-side">
            <div className="ord-card">
              <div className="ord-card-title">
                <i className="bi bi-person" /> Client
              </div>
              <div className="ord-client is-lg">
                <span className="ord-avatar">
                  {initials(order.customer.name)}
                </span>
                <div className="min-w-0">
                  <strong>{order.customer.name}</strong>
                  {order.customer.email && <span>{order.customer.email}</span>}
                </div>
              </div>
              <div className="ord-contact">
                <a href={`tel:${order.customer.phone}`}>
                  <i className="bi bi-telephone" /> {order.customer.phone}
                </a>
                <a
                  className="is-wa"
                  href={whatsappLink(
                    phoneIntl(order.customer.phone),
                    `Bonjour ${order.customer.name}, SubliMaroc vous contacte au sujet de votre commande ${order.number}.`,
                  )}
                  target="_blank"
                  rel="noreferrer"
                >
                  <i className="bi bi-whatsapp" /> WhatsApp
                </a>
              </div>
            </div>

            <div className="ord-card">
              <div className="ord-card-title">
                <i className="bi bi-truck" /> Livraison
              </div>
              <strong>{order.customer.city}</strong>
              <p>{order.customer.address}</p>
              {order.carrier && (
                <span className="ord-pay ord-carrier">
                  <i className="bi bi-truck" />
                  {order.carrier.name}
                  {order.carrier.delay ? ` · ${order.carrier.delay}` : ""}
                </span>
              )}
              <span className="ord-pay">
                <i
                  className={`bi ${order.paymentMethod === "cod" ? "bi-cash" : "bi-bank"}`}
                />
                {order.paymentMethod === "cod"
                  ? "Paiement à la livraison"
                  : "Virement bancaire"}
              </span>
            </div>

            {order.note && (
              <div className="ord-card is-note">
                <div className="ord-card-title">
                  <i className="bi bi-chat-left-text" /> Note du client
                </div>
                <p>{order.note}</p>
              </div>
            )}

            <div className="ord-card">
              <div className="ord-card-title">
                <i className="bi bi-whatsapp" /> Messages au client
              </div>
              {!msgs.data?.length ? (
                <p className="mb-0">
                  {msgs.loading ? "…" : "Aucun message pour cette commande."}
                </p>
              ) : (
                <div className="ord-msgs">
                  {msgs.data.map((m) => (
                    <div key={m.id} className="ord-msg">
                      <div className="ord-msg-head">
                        <strong>{MESSAGE_TITLES[m.status]}</strong>
                        {m.state === "sent" ? (
                          <span className="msg-state is-sent">
                            <i className="bi bi-check2-all" /> Envoyé
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="msg-send is-sm"
                            onClick={async () => {
                              await sendByWhatsApp(m);
                              msgs.reload();
                            }}
                          >
                            <i className="bi bi-whatsapp" /> Envoyer
                          </button>
                        )}
                      </div>
                      <p>{m.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="ord-card">
              <div className="ord-card-title">
                <i className="bi bi-clock-history" /> Historique
              </div>
              <ol className="ord-timeline">
                {[...order.history].reverse().map((h, k) => (
                  <li key={k} className={`is-${h.status}`}>
                    <span className="ord-timeline-dot">
                      <i className={`bi bi-${ORDER_STATUS[h.status].icon}`} />
                    </span>
                    <div>
                      <strong>{ORDER_STATUS[h.status].label}</strong>
                      <small>
                        {new Date(h.at).toLocaleDateString("fr-FR", {
                          day: "numeric",
                          month: "short",
                        })}{" "}
                        à {time(h.at)}
                      </small>
                      {h.note && <p>{h.note}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        </div>
      </Modal.Body>

      <div className="optm-foot">
        <span className="optm-foot-info">
          <i className="bi bi-info-circle" /> Une commande confirmée sort du
          stock.
        </span>
        <div className="d-flex gap-2">
          <button
            type="button"
            className="espace-btn espace-btn-ghost"
            onClick={onClose}
          >
            Fermer
          </button>
          <button
            type="button"
            className="espace-btn espace-btn-primary"
            onClick={save}
            disabled={saving || (status === order.status && !note.trim())}
          >
            {saving ? <Spinner size="sm" /> : <i className="bi bi-check2" />}
            Mettre à jour
          </button>
        </div>
      </div>
    </Modal>
  );
}
