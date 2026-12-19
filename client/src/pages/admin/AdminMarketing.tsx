import { useMemo, useState } from 'react';
import { Alert, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { formatPrice } from '../../lib/format';
import { useFetch } from '../../lib/hooks';

interface Totals {
  views: number;
  visitors: number;
  sessions: number;
  carts: number;
  orders: number;
  revenue: number;
  conversion: number;
}
interface DayPoint extends Omit<Totals, 'conversion'> {
  date: string;
}
interface NamedValue {
  name: string;
  value: number;
}
interface Analytics {
  days: number;
  totals: Totals;
  previous: Totals;
  series: DayPoint[];
  previousSeries: Record<MetricKey, number>[];
  countries: NamedValue[];
  cities: NamedValue[];
  pages: (NamedValue & { title: string })[];
  sources: NamedValue[];
  campaigns: NamedValue[];
  devices: NamedValue[];
  products: { id: string; name: string; slug: string; image: string; views: number; carts: number; orders: number; revenue: number; conversion: number }[];
  tracking: boolean;
}
interface Seo {
  site: string;
  average: number;
  products: { id: string; name: string; slug: string; kind: string; image: string; category: string; score: number; issues: string[] }[];
  categories: { id: string; name: string; slug: string; issues: string[] }[];
  checks: { customDomain: boolean; searchConsole: boolean };
}

type MetricKey = 'sessions' | 'visitors' | 'views' | 'orders';
const METRICS: { key: MetricKey; label: string }[] = [
  { key: 'sessions', label: 'Visites' },
  { key: 'visitors', label: 'Visiteurs' },
  { key: 'views', label: 'Pages vues' },
  { key: 'orders', label: 'Commandes' },
];

const nf = new Intl.NumberFormat('fr-FR');
const fmtN = (n: number) => nf.format(n);
const shortDate = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const longDate = (d: string) => {
  const s = new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const regionNames = (() => {
  try {
    return new Intl.DisplayNames(['fr'], { type: 'region' });
  } catch {
    return null;
  }
})();
const countryName = (code: string) => (code === 'XX' ? 'Inconnu' : (regionNames?.of(code) ?? code));
const flag = (code: string) =>
  /^[A-Z]{2}$/.test(code) && code !== 'XX' ? String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : '🌐';

function delta(cur: number, prev: number) {
  if (!prev) return cur ? null : 0;
  return Math.round(((cur - prev) / prev) * 100);
}

/** Petite courbe de tendance d'une tuile */
function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  const w = 96;
  const h = 28;
  const step = values.length > 1 ? w / (values.length - 1) : w;
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(h - 2 - (v / max) * (h - 4)).toFixed(1)}`).join(' ');
  return (
    <svg className="mk-spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <polyline points={pts} fill="none" />
    </svg>
  );
}

/** Courbe principale : période en cours (trait plein) et période précédente (pointillés) */
function TrendChart({ series, previous, metric }: { series: DayPoint[]; previous: number[] | null; metric: MetricKey }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = 240;
  const pad = { l: 40, r: 12, t: 12, b: 28 };
  const values = series.map((d) => d[metric]);
  const max = Math.max(4, ...values, ...(previous ?? []));
  const niceMax = Math.ceil(max / 4) * 4;
  const x = (i: number) => pad.l + (series.length > 1 ? (i * (W - pad.l - pad.r)) / (series.length - 1) : 0);
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / niceMax);
  const line = (vs: number[]) => vs.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = `${line(values)} L${x(values.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const ticks = [0, 1, 2, 3, 4].map((k) => (niceMax * k) / 4);
  const every = Math.max(1, Math.round(series.length / 6));
  const label = METRICS.find((m) => m.key === metric)!.label;

  return (
    <div className="mk-chart" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label} par jour`}>
        <defs>
          <linearGradient id="mk-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--mk-series)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--mk-series)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line className="mk-grid" x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} />
            <text className="mk-axis" x={pad.l - 8} y={y(t) + 4} textAnchor="end">
              {fmtN(t)}
            </text>
          </g>
        ))}
        {series.map((d, i) =>
          i % every === 0 || i === series.length - 1 ? (
            <text key={d.date} className="mk-axis" x={x(i)} y={H - 8} textAnchor="middle">
              {shortDate(d.date)}
            </text>
          ) : null,
        )}
        {previous && <path className="mk-prev" d={line(previous)} />}
        <path d={area} fill="url(#mk-fill)" />
        <path className="mk-line" d={line(values)} />
        {hover !== null && (
          <>
            <line className="mk-cross" x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} />
            <circle className="mk-dot" cx={x(hover)} cy={y(values[hover])} r={5} />
          </>
        )}
        {series.map((d, i) => (
          <rect
            key={d.date}
            x={x(i) - (W - pad.l - pad.r) / series.length / 2}
            y={pad.t}
            width={(W - pad.l - pad.r) / Math.max(1, series.length - 1)}
            height={H - pad.t - pad.b}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
          />
        ))}
      </svg>
      {hover !== null && (
        <div className="mk-tip" style={{ left: `${Math.min(84, Math.max(16, (x(hover) / W) * 100))}%` }}>
          <strong>{longDate(series[hover].date)}</strong>
          <span>
            <i className="mk-key" /> {label} : <b>{fmtN(values[hover])}</b>
          </span>
          {previous && (
            <span>
              <i className="mk-key is-prev" /> Période précédente : <b>{fmtN(previous[hover] ?? 0)}</b>
            </span>
          )}
          {metric !== 'orders' && series[hover].orders > 0 && (
            <span className="mk-tip-sub">
              {series[hover].orders} commande{series[hover].orders > 1 ? 's' : ''} · {formatPrice(series[hover].revenue)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

/** Barres horizontales : une seule teinte, valeur en texte */
function Bars({ rows, render, empty }: { rows: NamedValue[]; render?: (name: string) => React.ReactNode; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((s, r) => s + r.value, 0);
  if (!rows.length) return <p className="mk-empty">{empty}</p>;
  return (
    <ul className="mk-bars">
      {rows.map((r) => (
        <li key={r.name} title={`${r.name} : ${fmtN(r.value)} (${Math.round((r.value / total) * 100)} %)`}>
          <span className="mk-bar-name">{render ? render(r.name) : r.name}</span>
          <span className="mk-bar-track">
            <span className="mk-bar-fill" style={{ width: `${(r.value / max) * 100}%` }} />
          </span>
          <span className="mk-bar-val">
            {fmtN(r.value)} <small>{Math.round((r.value / total) * 100)} %</small>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Panel({ title, icon, children, extra }: { title: string; icon: string; children: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <section className="mk-panel">
      <header>
        <h2>
          <i className={`bi ${icon}`} /> {title}
        </h2>
        {extra}
      </header>
      {children}
    </section>
  );
}

function TrafficTab() {
  const [days, setDays] = useState(30);
  const [metric, setMetric] = useState<MetricKey>('sessions');
  const { data, loading, error } = useFetch<Analytics>(`/admin/marketing/analytics?days=${days}`);

  if (error) return <Alert variant="danger">{error}</Alert>;
  if (!data)
    return (
      <div className="text-center py-5">
        <Spinner />
      </div>
    );
  const t = data.totals;
  const p = data.previous;
  const tiles: { key: string; label: string; icon: string; value: string; d: number | null; spark: number[]; hint?: string }[] = [
    { key: 'sessions', label: 'Visites', icon: 'bi-door-open', value: fmtN(t.sessions), d: delta(t.sessions, p.sessions), spark: data.series.map((s) => s.sessions) },
    { key: 'visitors', label: 'Visiteurs', icon: 'bi-people', value: fmtN(t.visitors), d: delta(t.visitors, p.visitors), spark: data.series.map((s) => s.visitors), hint: 'Personnes différentes par jour, additionnées' },
    { key: 'views', label: 'Pages vues', icon: 'bi-file-earmark-text', value: fmtN(t.views), d: delta(t.views, p.views), spark: data.series.map((s) => s.views) },
    { key: 'carts', label: 'Ajouts au panier', icon: 'bi-bag-plus', value: fmtN(t.carts), d: delta(t.carts, p.carts), spark: data.series.map((s) => s.carts) },
    { key: 'orders', label: 'Commandes', icon: 'bi-receipt', value: fmtN(t.orders), d: delta(t.orders, p.orders), spark: data.series.map((s) => s.orders) },
    { key: 'revenue', label: 'Chiffre d’affaires', icon: 'bi-cash-stack', value: formatPrice(t.revenue), d: delta(t.revenue, p.revenue), spark: data.series.map((s) => s.revenue) },
  ];
  const prevSeries = data.previousSeries.some((s) => s[metric] > 0) ? data.previousSeries.map((s) => s[metric]) : null;
  const devTotal = data.devices.reduce((s, d) => s + d.value, 0);
  const funnel = [
    { label: 'Visites', value: t.sessions },
    { label: 'Ajouts au panier', value: t.carts },
    { label: 'Commandes', value: t.orders },
  ];

  return (
    <>
      <div className="mk-toolbar">
        <div className="mk-seg" role="tablist" aria-label="Période">
          {[7, 30, 90].map((d) => (
            <button key={d} type="button" className={days === d ? 'is-on' : ''} onClick={() => setDays(d)}>
              {d} jours
            </button>
          ))}
        </div>
        {loading && <Spinner size="sm" />}
        <span className="mk-period">
          Comparé aux {days} jours précédents
        </span>
      </div>

      {!data.tracking && (
        <div className="mk-info">
          <i className="bi bi-broadcast" />
          <div>
            <strong>La mesure d’audience vient d’être activée.</strong> Les visites sont comptées à partir de maintenant : les courbes se
            remplissent au fil des jours. Les commandes et le chiffre d’affaires sont déjà calculés à partir de vos ventes.
          </div>
        </div>
      )}

      <div className="mk-kpis">
        {tiles.map((k) => (
          <div key={k.key} className="mk-kpi" title={k.hint}>
            <div className="mk-kpi-head">
              <span className="mk-kpi-icon">
                <i className={`bi ${k.icon}`} />
              </span>
              {k.label}
            </div>
            <div className="mk-kpi-value">{k.value}</div>
            <div className="mk-kpi-foot">
              {k.d === null ? (
                <span className="mk-delta is-new">nouveau</span>
              ) : (
                <span className={`mk-delta ${k.d > 0 ? 'is-up' : k.d < 0 ? 'is-down' : ''}`}>
                  <i className={`bi ${k.d > 0 ? 'bi-arrow-up-right' : k.d < 0 ? 'bi-arrow-down-right' : 'bi-dash'}`} />
                  {k.d > 0 ? '+' : ''}
                  {k.d} %
                </span>
              )}
              <Spark values={k.spark} />
            </div>
          </div>
        ))}
      </div>

      <div className="mk-grid-2">
        <Panel
          title="Fréquentation"
          icon="bi-graph-up"
          extra={
            <div className="mk-chips">
              {METRICS.map((m) => (
                <button key={m.key} type="button" className={metric === m.key ? 'is-on' : ''} onClick={() => setMetric(m.key)}>
                  {m.label}
                </button>
              ))}
            </div>
          }
        >
          <TrendChart series={data.series} previous={prevSeries} metric={metric} />
        </Panel>

        <Panel title="Conversion" icon="bi-funnel">
          <div className="mk-conv">
            <div className="mk-conv-rate">
              <span>{t.conversion.toLocaleString('fr-FR')} %</span>
              <small>des visites finissent en commande</small>
            </div>
            <ol className="mk-funnel">
              {funnel.map((f, i) => {
                const pct = funnel[0].value ? (f.value / funnel[0].value) * 100 : 0;
                return (
                  <li key={f.label}>
                    <div className="mk-funnel-top">
                      <span>{f.label}</span>
                      <b>{fmtN(f.value)}</b>
                    </div>
                    <span className="mk-bar-track">
                      <span className="mk-bar-fill" style={{ width: `${i === 0 ? (f.value ? 100 : 0) : Math.min(100, pct)}%` }} />
                    </span>
                    {i > 0 && funnel[0].value > 0 && <small>{pct.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} % des visites</small>}
                  </li>
                );
              })}
            </ol>
          </div>
        </Panel>
      </div>

      <div className="mk-grid-3">
        <Panel title="D’où viennent les visiteurs" icon="bi-signpost-split">
          <Bars rows={data.sources} empty="Pas encore de visite." />
        </Panel>
        <Panel title="Visites par pays" icon="bi-globe-europe-africa">
          <Bars
            rows={data.countries}
            empty="Pas encore de visite."
            render={(c) => (
              <>
                <span className="mk-flag">{flag(c)}</span> {countryName(c)}
              </>
            )}
          />
        </Panel>
        <Panel title="Villes du Maroc" icon="bi-geo-alt">
          <Bars rows={data.cities} empty="Les villes apparaissent sur le site en ligne (pas en local)." />
          {devTotal > 0 && (
            <div className="mk-devices">
              <div className="mk-devices-bar">
                {data.devices.map((d, i) => (
                  <span key={d.name} className={`mk-dev-${i}`} style={{ width: `${(d.value / devTotal) * 100}%` }} title={`${d.name} : ${fmtN(d.value)}`} />
                ))}
              </div>
              <ul>
                {data.devices.map((d, i) => (
                  <li key={d.name}>
                    <i className={`mk-dev-${i}`} /> {d.name} <b>{Math.round((d.value / devTotal) * 100)} %</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      </div>

      <div className="mk-grid-2 is-even">
        <Panel title="Produits les plus vus" icon="bi-box-seam">
          {data.products.length === 0 ? (
            <p className="mk-empty">Aucune fiche produit vue sur la période.</p>
          ) : (
            <div className="table-responsive">
              <table className="mk-table">
                <thead>
                  <tr>
                    <th>Produit</th>
                    <th className="num">Vues</th>
                    <th className="num">Paniers</th>
                    <th className="num">Commandes</th>
                    <th className="num">Conversion</th>
                  </tr>
                </thead>
                <tbody>
                  {data.products.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <Link to={`/produit/${r.slug}`} className="mk-prod">
                          {r.image ? <img src={r.image} alt="" /> : <span className="mk-prod-ph" />}
                          <span>{r.name}</span>
                        </Link>
                      </td>
                      <td className="num">{fmtN(r.views)}</td>
                      <td className="num">{fmtN(r.carts)}</td>
                      <td className="num">{fmtN(r.orders)}</td>
                      <td className="num">
                        <b>{r.conversion.toLocaleString('fr-FR')} %</b>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        <Panel title="Pages les plus visitées" icon="bi-file-earmark-bar-graph">
          {data.pages.length === 0 ? (
            <p className="mk-empty">Pas encore de visite.</p>
          ) : (
            <ol className="mk-pages">
              {data.pages.map((pg) => (
                <li key={pg.name}>
                  <span className="mk-page-val">{fmtN(pg.value)}</span>
                  <span className="mk-page-name">
                    <strong>{pg.title || pageLabel(pg.name)}</strong>
                    <small>{pg.name}</small>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <Panel title="Campagnes" icon="bi-megaphone">
        {data.campaigns.length === 0 ? (
          <div className="mk-howto">
            <p>
              Aucune campagne mesurée. Pour suivre une publicité ou une publication, ajoutez <code>?utm_source=…&amp;utm_campaign=…</code> au
              lien partagé, par exemple :
            </p>
            <code className="mk-code">https://sublimaroc-927c4.web.app/services?utm_source=instagram&amp;utm_campaign=ramadan</code>
          </div>
        ) : (
          <Bars rows={data.campaigns} empty="" />
        )}
      </Panel>
    </>
  );
}

const PAGE_LABELS: Record<string, string> = {
  '/': 'Accueil',
  '/services': 'Services',
  '/boutique': 'Boutique',
  '/impression-3d': 'Impression 3D',
  '/devis': 'Demande de devis',
  '/contact': 'Contact',
  '/panier': 'Panier',
  '/suivi': 'Suivi de commande',
  '/favoris': 'Favoris',
};
function pageLabel(path: string) {
  if (PAGE_LABELS[path]) return PAGE_LABELS[path];
  if (path.startsWith('/boutique/')) return `Boutique · ${path.slice(10).replace(/-/g, ' ')}`;
  if (path.startsWith('/commande/confirmation')) return 'Confirmation de commande';
  return path;
}

function scoreTone(s: number) {
  if (s >= 80) return { cls: 'is-good', label: 'Bon', icon: 'bi-check-circle-fill' };
  if (s >= 50) return { cls: 'is-warn', label: 'À améliorer', icon: 'bi-exclamation-circle-fill' };
  return { cls: 'is-bad', label: 'Faible', icon: 'bi-x-circle-fill' };
}

function SeoTab() {
  const { data, error } = useFetch<Seo>('/admin/marketing/seo');
  const [filter, setFilter] = useState<'all' | 'todo'>('todo');
  const rows = useMemo(() => (data?.products ?? []).filter((r) => filter === 'all' || r.score < 80), [data, filter]);
  if (error) return <Alert variant="danger">{error}</Alert>;
  if (!data)
    return (
      <div className="text-center py-5">
        <Spinner />
      </div>
    );
  const tone = scoreTone(data.average);
  const good = data.products.filter((r) => r.score >= 80).length;
  const site = data.site || location.origin;
  const checks = [
    { ok: true, title: 'Plan du site (sitemap.xml)', text: 'Liste de toutes les pages et fiches produits pour Google, mis à jour à chaque publication.', link: `${site}/sitemap.xml` },
    { ok: true, title: 'Fichier robots.txt', text: 'Indique à Google les pages à ignorer (admin, panier, compte).', link: `${site}/robots.txt` },
    { ok: true, title: 'Titre et description par page', text: 'Chaque page et chaque fiche produit a son titre et sa description dans Google et dans les partages.' },
    {
      ok: data.checks.customDomain,
      title: 'Nom de domaine',
      text: data.checks.customDomain ? site : 'Le site est sur une adresse web.app. Un domaine (ex. sublimaroc.ma) inspire confiance et se référence mieux.',
    },
    {
      ok: data.checks.searchConsole,
      title: 'Google Search Console',
      text: data.checks.searchConsole
        ? 'Connectée.'
        : 'À connecter : clics, impressions et mots-clés Google. Déclarez le site dans Search Console (voir ci-dessous).',
    },
  ];

  return (
    <>
      <div className="mk-grid-2">
        <section className="mk-panel mk-score">
          <div className={`mk-ring ${tone.cls}`} style={{ ['--p' as string]: `${data.average}` }}>
            <span>
              <b>{data.average}</b>
              <small>/100</small>
            </span>
          </div>
          <div>
            <h2>Score SEO des fiches produits</h2>
            <p>
              <span className={`mk-pill ${tone.cls}`}>
                <i className={`bi ${tone.icon}`} /> {tone.label}
              </span>{' '}
              {good} fiche{good > 1 ? 's' : ''} sur {data.products.length} au-dessus de 80.
            </p>
            <p className="mk-muted">
              Le score mesure ce que Google utilise pour classer une fiche : un nom clair, une description riche, une accroche, plusieurs
              photos, une catégorie et des mots-clés.
            </p>
          </div>
        </section>
        <Panel title="Bases du référencement" icon="bi-list-check">
          <ul className="mk-checks">
            {checks.map((c) => (
              <li key={c.title} className={c.ok ? 'is-ok' : 'is-todo'}>
                <i className={`bi ${c.ok ? 'bi-check-circle-fill' : 'bi-circle'}`} />
                <div>
                  <strong>{c.title}</strong>
                  <span>
                    {c.text}{' '}
                    {c.link && (
                      <a href={c.link} target="_blank" rel="noreferrer">
                        Ouvrir <i className="bi bi-box-arrow-up-right" />
                      </a>
                    )}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel
        title="Optimisation des fiches produits"
        icon="bi-search"
        extra={
          <div className="mk-chips">
            <button type="button" className={filter === 'todo' ? 'is-on' : ''} onClick={() => setFilter('todo')}>
              À améliorer ({data.products.length - good})
            </button>
            <button type="button" className={filter === 'all' ? 'is-on' : ''} onClick={() => setFilter('all')}>
              Toutes ({data.products.length})
            </button>
          </div>
        }
      >
        {rows.length === 0 ? (
          <p className="mk-empty">
            <i className="bi bi-stars" /> Toutes les fiches produits sont bien optimisées.
          </p>
        ) : (
          <ul className="mk-seo-list">
            {rows.map((r) => {
              const tn = scoreTone(r.score);
              return (
                <li key={r.id}>
                  {r.image ? <img src={r.image} alt="" /> : <span className="mk-prod-ph" />}
                  <div className="mk-seo-main">
                    <div className="mk-seo-head">
                      <strong>{r.name}</strong>
                      {r.category && <small>{r.category}</small>}
                    </div>
                    {r.issues.length > 0 && (
                      <ul className="mk-issues">
                        {r.issues.map((i) => (
                          <li key={i}>{i}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div className="mk-seo-side">
                    <span className={`mk-pill ${tn.cls}`}>
                      <i className={`bi ${tn.icon}`} /> {r.score}/100
                    </span>
                    <Link to={`/admin/produits/${r.kind === 'shop' ? 'boutique' : 'impression'}?modifier=${r.id}`} className="mk-link">
                      <i className="bi bi-pencil" /> Modifier
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      {data.categories.some((c) => c.issues.length) && (
        <Panel title="Catégories" icon="bi-grid">
          <ul className="mk-cat-list">
            {data.categories
              .filter((c) => c.issues.length)
              .map((c) => (
                <li key={c.id}>
                  <strong>{c.name}</strong>
                  <span>{c.issues.join(' · ')}</span>
                </li>
              ))}
          </ul>
          <Link to="/admin/categories" className="mk-link">
            <i className="bi bi-pencil" /> Compléter les catégories
          </Link>
        </Panel>
      )}

      {!data.checks.searchConsole && (
        <Panel title="Connecter Google Search Console" icon="bi-google">
          <ol className="mk-steps">
            <li>
              Ouvrez <a href="https://search.google.com/search-console" target="_blank" rel="noreferrer">search.google.com/search-console</a>{' '}
              avec votre compte Google, puis « Ajouter une propriété » → <b>Préfixe de l’URL</b> → <code>{site}/</code>.
            </li>
            <li>
              Choisissez la validation par <b>Balise HTML</b> et envoyez-moi la balise <code>&lt;meta name="google-site-verification" …&gt;</code> :
              je l’ajoute au site, puis vous cliquez sur « Valider ».
            </li>
            <li>
              Dans <b>Sitemaps</b>, ajoutez <code>sitemap.xml</code>.
            </li>
            <li>
              Dans <b>Paramètres → Utilisateurs et autorisations</b>, ajoutez l’adresse e-mail du compte de service Firebase (elle finit par{' '}
              <code>iam.gserviceaccount.com</code>) avec l’autorisation « Restreint » : les clics et mots-clés Google s’afficheront ici.
            </li>
          </ol>
        </Panel>
      )}
    </>
  );
}

export default function AdminMarketing() {
  const [tab, setTab] = useState<'traffic' | 'seo'>('traffic');
  return (
    <div className="opt-page mk-page">
      <header className="opt-head">
        <div>
          <span className="opt-eyebrow mk-eyebrow">
            <i className="bi bi-graph-up-arrow" /> Marketing
          </span>
          <h1>SEO &amp; marketing digital</h1>
          <p>Fréquentation du site, provenance des visiteurs, conversion en commandes et optimisation des fiches pour Google.</p>
        </div>
      </header>
      <div className="mk-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'traffic'} className={tab === 'traffic' ? 'is-on' : ''} onClick={() => setTab('traffic')}>
          <i className="bi bi-bar-chart-line" /> Statistiques de fréquentation
        </button>
        <button type="button" role="tab" aria-selected={tab === 'seo'} className={tab === 'seo' ? 'is-on' : ''} onClick={() => setTab('seo')}>
          <i className="bi bi-search" /> Référencement Google
        </button>
      </div>
      {tab === 'traffic' ? <TrafficTab /> : <SeoTab />}
    </div>
  );
}
