/**
 * Mesure d'audience maison : une requête par page vue, sans cookie ni donnée personnelle.
 * Le navigateur garde seulement le jour de la dernière visite et une session de 30 minutes.
 */
const BASE = import.meta.env.VITE_API_URL ?? '';
const DAY_KEY = 'sm-visit-day';
const SESSION_KEY = 'sm-visit-session';
export const NO_TRACK_KEY = 'sm-no-track';
const SESSION_MS = 30 * 60 * 1000;

const today = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Casablanca', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

/** Google, Facebook, WhatsApp… à partir du référent ou des paramètres utm_ */
function sourceOf(): { source: string; campaign?: string } {
  const q = new URLSearchParams(location.search);
  const utm = q.get('utm_source');
  const campaign = q.get('utm_campaign') || undefined;
  if (q.get('gclid')) return { source: 'Google Ads', campaign };
  if (q.get('fbclid') && !utm) return { source: 'Facebook', campaign };
  if (utm) return { source: utm.slice(0, 40), campaign };
  let host = '';
  try {
    host = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : '';
  } catch {
    host = '';
  }
  if (!host || host === location.hostname) return { source: 'Direct', campaign };
  const known: [RegExp, string][] = [
    [/google\./, 'Google'],
    [/bing\.|duckduckgo|yahoo|ecosia/, 'Autres moteurs'],
    [/facebook|fb\.com|messenger/, 'Facebook'],
    [/instagram/, 'Instagram'],
    [/whatsapp|wa\.me/, 'WhatsApp'],
    [/tiktok/, 'TikTok'],
    [/youtube|youtu\.be/, 'YouTube'],
    [/linkedin|lnkd/, 'LinkedIn'],
    [/t\.co$|twitter|x\.com/, 'X (Twitter)'],
  ];
  for (const [re, name] of known) if (re.test(host)) return { source: name, campaign };
  return { source: host.slice(0, 40), campaign };
}

function send(body: Record<string, unknown>) {
  if (localStorage.getItem(NO_TRACK_KEY)) return;
  try {
    void fetch(`${BASE}/api/track`, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => undefined);
  } catch {
    /* jamais bloquant */
  }
}

export function trackView(path: string, productId?: string) {
  const day = today();
  const newVisitor = localStorage.getItem(DAY_KEY) !== day;
  localStorage.setItem(DAY_KEY, day);
  const last = Number(sessionStorage.getItem(SESSION_KEY) || 0);
  const newSession = !last || Date.now() - last > SESSION_MS;
  sessionStorage.setItem(SESSION_KEY, String(Date.now()));
  send({ t: 'view', path, productId, newVisitor, newSession, ...(newSession ? sourceOf() : {}) });
}

export function trackCart(productId: string) {
  send({ t: 'cart', path: location.pathname, productId });
}
