import { Router } from 'express';
import { z } from 'zod';
import { store } from '../lib/store.js';
import { nowIso } from '../lib/slug.js';
import { autoSendEnabled, DEFAULT_TEMPLATES, getTemplates, siteUrl } from '../lib/notify.js';
import { requireAdmin } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import type { CustomerMessage, OrderStatus } from '../types.js';

/** Messages envoyés aux clients : modèles par statut et historique (réservé aux administrateurs) */
export const messagesRouter = Router();
messagesRouter.use(requireAdmin);

const isStatus = (s: string): s is OrderStatus => s in DEFAULT_TEMPLATES;

/** Modèles + mode d'envoi (automatique ou en un clic) */
messagesRouter.get('/templates', async (_req, res) => {
  res.json({ templates: await getTemplates(), autoSend: autoSendEnabled(), siteUrl: siteUrl(), defaults: DEFAULT_TEMPLATES });
});

const templateSchema = z.object({
  enabled: z.boolean(),
  body: z.string().trim().max(1000, 'Message trop long (1000 caractères maximum)'),
});

messagesRouter.put('/templates/:status', async (req, res) => {
  const status = String(req.params.status);
  if (!isStatus(status)) throw new HttpError(404, 'Statut inconnu');
  const data = templateSchema.parse(req.body);
  if (data.enabled && !data.body) throw new HttpError(400, 'Écrivez le message ou désactivez l’envoi');
  const doc = { status, ...data, updatedAt: nowIso() };
  if (await store.get('messageTemplates', status)) await store.update('messageTemplates', status, doc);
  else await store.create('messageTemplates', doc, status);
  res.json({ ok: true });
});

/** Revenir au texte proposé par défaut */
messagesRouter.delete('/templates/:status', async (req, res) => {
  const status = String(req.params.status);
  if (!isStatus(status)) throw new HttpError(404, 'Statut inconnu');
  await store.remove('messageTemplates', status);
  res.json({ ok: true });
});

/** Historique des messages, du plus récent au plus ancien (filtrable par commande) */
messagesRouter.get('/', async (req, res) => {
  const orderId = req.query.orderId ? String(req.query.orderId) : null;
  const list = await store.list<CustomerMessage>('messages', orderId ? [['orderId', orderId]] : []);
  res.json(list.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
});

/** Marquer un message comme envoyé (après l'envoi en un clic sur WhatsApp) */
messagesRouter.patch('/:id/sent', async (req, res) => {
  const id = String(req.params.id);
  if (!(await store.get('messages', id))) throw new HttpError(404, 'Message introuvable');
  await store.update('messages', id, { state: 'sent', sentAt: nowIso(), error: '' });
  res.json({ ok: true });
});

messagesRouter.delete('/:id', async (req, res) => {
  await store.remove('messages', String(req.params.id));
  res.json({ ok: true });
});
