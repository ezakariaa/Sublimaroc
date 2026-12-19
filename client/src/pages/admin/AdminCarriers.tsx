import { useMemo, useRef, useState } from "react";
import { Alert, Spinner } from "react-bootstrap";
import { api } from "../../lib/api";
import { formatPrice } from "../../lib/format";
import { useFetch } from "../../lib/hooks";
import { shippingQuote } from "../../lib/shipping";
import type { Carrier } from "../../lib/types";
import CarrierFormModal from "./CarrierFormModal";

// transporteurs dépliés (tous réduits par défaut), mémorisés dans le navigateur
const OPEN_KEY = "sm-carriers-open";

const priceLabel = (p: number) => (p === 0 ? "Gratuit" : formatPrice(p));
const cityCount = (c: Carrier) =>
  c.zones.reduce((n, z) => n + z.cities.length, 0);

/** Transporteurs & livraison : prix par zone de villes (collection `carriers`) */
export default function AdminCarriers() {
  const {
    data,
    loading,
    error: loadError,
    reload,
  } = useFetch<Carrier[]>("/carriers?all=1");
  // undefined : fenêtre fermée ; null : nouveau transporteur
  const [editing, setEditing] = useState<Carrier | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [testCity, setTestCity] = useState("");
  const [opened, setOpened] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(OPEN_KEY) || "[]");
    } catch {
      return [];
    }
  });
  const toggleFold = (id: string) =>
    setOpened((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem(OPEN_KEY, JSON.stringify(next));
      return next;
    });

  // Ordre d'affichage par glisser-déposer (poignée à gauche de chaque transporteur)
  const [order, setOrder] = useState<string[] | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const dragRef = useRef<string | null>(null);

  const loaded = data ?? [];
  const all = order
    ? [
        ...order.map((id) => loaded.find((c) => c.id === id)).filter((c): c is Carrier => !!c),
        ...loaded.filter((c) => !order.includes(c.id)),
      ]
    : loaded;

  const saveOrder = async (ids: string[]) => {
    setOrder(ids);
    setError(null);
    try {
      await api.put("/carriers/order", { ids });
      setNotice("Ordre des transporteurs enregistré : il est repris à la commande.");
      reload();
    } catch (e) {
      setError((e as Error).message);
      setOrder(null);
    }
  };

  const moveTo = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    const ids = all.map((c) => c.id);
    const from = ids.indexOf(fromId);
    const to = ids.indexOf(toId);
    ids.splice(to, 0, ids.splice(from, 1)[0]);
    void saveOrder(ids);
  };

  const moveBy = (id: string, delta: -1 | 1) => {
    const ids = all.map((c) => c.id);
    const i = ids.indexOf(id);
    const j = i + delta;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    void saveOrder(ids);
  };
  const active = all.filter((c) => c.active);
  const nextOrder = all.length
    ? Math.max(...all.map((c) => c.order ?? 0)) + 1
    : 0;
  const allCities = useMemo(
    () =>
      [...new Set(all.flatMap((c) => c.zones.flatMap((z) => z.cities)))].sort(
        (a, b) => a.localeCompare(b, "fr"),
      ),
    [all],
  );
  const cheapest = active.length
    ? Math.min(...active.flatMap((c) => c.zones.map((z) => z.price)))
    : null;

  const run = async (
    id: string,
    action: () => Promise<unknown>,
    message?: string,
  ) => {
    setBusyId(id);
    setError(null);
    try {
      await action();
      if (message) setNotice(message);
      reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const toggle = (c: Carrier) =>
    run(
      c.id,
      () => api.patch(`/carriers/${c.id}`, { active: !c.active }),
      c.active
        ? `« ${c.name} » n’est plus proposé aux clients.`
        : `« ${c.name} » est proposé aux clients.`,
    );

  const remove = (c: Carrier) => {
    if (
      !window.confirm(
        `Supprimer définitivement le transporteur « ${c.name} » ?`,
      )
    )
      return;
    run(
      c.id,
      () => api.del(`/carriers/${c.id}`),
      `Transporteur « ${c.name} » supprimé.`,
    );
  };

  return (
    <div className="opt-page">
      <header className="opt-head">
        <div>
          <span className="opt-eyebrow car-eyebrow">
            <i className="bi bi-truck" /> Livraison
          </span>
          <h1>Transporteurs &amp; livraison</h1>
          <p>
            Vos transporteurs et leurs prix par zone de villes. Le client
            choisit son transporteur à la commande ; le prix est recalculé par
            le serveur.
          </p>
        </div>
        <div className="opt-head-actions">
          <button
            type="button"
            className="espace-btn espace-btn-primary"
            onClick={() => setEditing(null)}
          >
            <i className="bi bi-plus-lg" />
            Nouveau transporteur
          </button>
        </div>
      </header>

      <div className="opt-summary">
        {[
          {
            tone: "blue",
            icon: "bi-truck",
            value: all.length,
            label: "Transporteurs",
          },
          {
            tone: "green",
            icon: "bi-check2-circle",
            value: active.length,
            label: "Proposés aux clients",
          },
          {
            tone: "amber",
            icon: "bi-geo-alt",
            value: allCities.length,
            label: "Villes desservies",
          },
          {
            tone: "magenta",
            icon: "bi-cash-coin",
            value: cheapest === null ? "—" : priceLabel(cheapest),
            label: "Prix le plus bas",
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

      {(error || loadError) && (
        <Alert variant="danger">{error ?? loadError}</Alert>
      )}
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
            ? "Aucun transporteur actif : le site applique le forfait d’origine (frais fixes, gratuits au-delà du seuil)."
            : "À la commande, le client choisit sa ville puis un transporteur qui la dessert. Une ville non desservie ne peut pas être livrée."}
        </div>
      )}

      {all.length > 0 && (
        <div className="car-tester">
          <label className="car-tester-input">
            <i className="bi bi-geo-alt" />
            <input
              type="search"
              list="car-cities"
              placeholder="Tester une ville : prix et délai par transporteur…"
              aria-label="Tester une ville"
              value={testCity}
              onChange={(e) => setTestCity(e.target.value)}
            />
            <datalist id="car-cities">
              {allCities.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
          {testCity.trim() && (
            <ul className="car-tester-result" aria-live="polite">
              {all.map((c) => {
                const q = shippingQuote(c, testCity, 0);
                return (
                  <li key={c.id} className={q ? "" : "is-none"}>
                    <span>
                      <i className="bi bi-truck" /> {c.name}
                      {!c.active && <small> (désactivé)</small>}
                    </span>
                    <strong>
                      {q
                        ? `${priceLabel(q.price)}${q.delay ? ` · ${q.delay}` : ""}`
                        : "Non desservie"}
                    </strong>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {loading ? (
        <section className="opt-panel">
          <div className="opt-empty">
            <Spinner />
          </div>
        </section>
      ) : !all.length ? (
        <section className="opt-panel">
          <div className="opt-empty">
            <span className="opt-empty-icon">
              <i className="bi bi-truck" />
            </span>
            <h2>Aucun transporteur pour l’instant</h2>
            <p>
              Ajoutez vos transporteurs (Amana, CTM, livreur local…) avec leurs
              prix par zone de villes.
            </p>
            <button
              type="button"
              className="espace-btn espace-btn-primary"
              onClick={() => setEditing(null)}
            >
              <i className="bi bi-plus-lg" /> Nouveau transporteur
            </button>
          </div>
        </section>
      ) : (
        <div className="car-list">
          {all.map((c) => {
            const open = expanded === c.id;
            const isFolded = !opened.includes(c.id);
            const prices = c.zones.map((z) => z.price);
            const min = Math.min(...prices);
            const max = Math.max(...prices);
            return (
              <article
                key={c.id}
                className={`car-card${c.active ? "" : " is-off"}${isFolded ? " is-folded" : ""}${dragId === c.id ? " is-dragging" : ""}${overId === c.id && dragId !== c.id ? " is-over" : ""}`}
                onDragOver={(e) => {
                  if (!dragRef.current) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (overId !== c.id) setOverId(c.id);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const from = dragRef.current || e.dataTransfer.getData("text/plain");
                  if (from) moveTo(from, c.id);
                  dragRef.current = null;
                  setDragId(null);
                  setOverId(null);
                }}
              >
                <header className="car-card-head">
                  <span
                    role="button"
                    tabIndex={0}
                    className="car-drag"
                    draggable={all.length > 1}
                    title="Glisser pour changer l’ordre (ou flèches haut / bas)"
                    aria-label={`Déplacer ${c.name} (flèches haut et bas)`}
                    onDragStart={(e) => {
                      dragRef.current = c.id;
                      setDragId(c.id);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", c.id);
                      const card = e.currentTarget.closest("article");
                      if (card) e.dataTransfer.setDragImage(card, 30, 30);
                    }}
                    onDragEnd={() => {
                      dragRef.current = null;
                      setDragId(null);
                      setOverId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                        e.preventDefault();
                        moveBy(c.id, e.key === "ArrowUp" ? -1 : 1);
                      }
                    }}
                  >
                    <i className="bi bi-grip-vertical" />
                  </span>
                  <span className="car-card-icon">
                    <i className="bi bi-truck" />
                  </span>
                  <div className="car-card-title">
                    <h3>
                      {c.name}
                      <span className={`car-status${c.active ? " is-on" : ""}`}>
                        {c.active ? "Proposé" : "Désactivé"}
                      </span>
                    </h3>
                    {c.description && <p>{c.description}</p>}
                  </div>
                  <div className="car-card-actions">
                    <button
                      type="button"
                      className={`car-switch${c.active ? " is-on" : ""}`}
                      role="switch"
                      aria-checked={c.active}
                      title={
                        c.active ? "Ne plus proposer" : "Proposer aux clients"
                      }
                      disabled={busyId === c.id}
                      onClick={() => toggle(c)}
                    >
                      <span />
                    </button>
                    <button
                      type="button"
                      className="opt-action car-fold-btn"
                      title={isFolded ? "Afficher les zones" : "Réduire"}
                      aria-label={
                        isFolded
                          ? `Afficher les zones de ${c.name}`
                          : `Réduire ${c.name}`
                      }
                      aria-expanded={!isFolded}
                      onClick={() => toggleFold(c.id)}
                    >
                      <i className="bi bi-chevron-up" />
                    </button>
                    <button
                      type="button"
                      className="opt-action"
                      title="Modifier"
                      aria-label={`Modifier ${c.name}`}
                      onClick={() => setEditing(c)}
                    >
                      <i className="bi bi-pencil" />
                    </button>
                    <button
                      type="button"
                      className="opt-action is-danger"
                      title="Supprimer"
                      aria-label={`Supprimer ${c.name}`}
                      disabled={busyId === c.id}
                      onClick={() => remove(c)}
                    >
                      <i className="bi bi-trash3" />
                    </button>
                  </div>
                </header>

                <dl className="car-facts">
                  <div>
                    <dt>Tarifs</dt>
                    <dd>
                      {min === max
                        ? priceLabel(min)
                        : `${formatPrice(min)} – ${formatPrice(max)}`}
                    </dd>
                  </div>
                  <div>
                    <dt>Zones</dt>
                    <dd>{c.zones.length}</dd>
                  </div>
                  <div>
                    <dt>Villes</dt>
                    <dd>{cityCount(c)}</dd>
                  </div>
                  <div>
                    <dt>Délai</dt>
                    <dd>{c.delay || "—"}</dd>
                  </div>
                  <div>
                    <dt>Gratuite dès</dt>
                    <dd>
                      {c.freeFrom !== null ? formatPrice(c.freeFrom) : "—"}
                    </dd>
                  </div>
                </dl>

                {!isFolded && (
                  <ul className="car-zones">
                    {[...c.zones]
                      .sort((a, b) => a.price - b.price)
                      .map((z) => {
                        const shown = open ? z.cities : z.cities.slice(0, 10);
                        const more = z.cities.length - shown.length;
                        return (
                          <li key={z.id} className="car-zone">
                            <div className="car-zone-head">
                              <span className="car-zone-price">
                                {priceLabel(z.price)}
                              </span>
                              <span className="car-zone-meta">
                                <i className="bi bi-clock" />{" "}
                                {z.delay || c.delay || "délai non précisé"} ·{" "}
                                {z.cities.length} ville
                                {z.cities.length > 1 ? "s" : ""}
                              </span>
                            </div>
                            <div className="car-chips">
                              {shown.map((city) => (
                                <span key={city}>{city}</span>
                              ))}
                              {more > 0 && (
                                <button
                                  type="button"
                                  className="is-more"
                                  onClick={() => setExpanded(c.id)}
                                >
                                  +{more}
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                  </ul>
                )}
                {open && !isFolded && (
                  <button
                    type="button"
                    className="car-collapse"
                    onClick={() => setExpanded(null)}
                  >
                    <i className="bi bi-chevron-up" /> Réduire
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}

      {editing !== undefined && (
        <CarrierFormModal
          carrier={editing}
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
