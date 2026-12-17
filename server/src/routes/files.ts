import { Router } from 'express';
import { readFile } from '../lib/files.js';
import { HttpError } from '../middleware/errors.js';

export const filesRouter = Router();

/** GET /api/files/{id} : renvoie le fichier décodé depuis Firestore */
filesRouter.get('/:id', async (req, res) => {
  const file = await readFile(String(req.params.id));
  if (!file) throw new HttpError(404, 'Fichier introuvable');
  const { meta, body } = file;
  const etag = `"${meta.id}"`;
  // Un fichier ne change jamais : les navigateurs peuvent le garder en cache
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('ETag', etag);
  if (req.headers['if-none-match'] === etag) {
    res.status(304).end();
    return;
  }
  const isImage = meta.mime.startsWith('image/');
  res.setHeader('Content-Type', meta.mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // Un SVG envoyé par un client ne doit pas pouvoir exécuter de script
  if (meta.mime === 'image/svg+xml') res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
  const safeName = meta.name.replace(/[^\w.-]+/g, '_');
  res.setHeader('Content-Disposition', `${isImage ? 'inline' : 'attachment'}; filename="${safeName}"`);
  res.send(body);
});
