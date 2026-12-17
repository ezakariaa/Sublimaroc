import { Router } from 'express';
import { DIRECT_MAX_BYTES, readFile, readFileChunk, readFileMeta } from '../lib/files.js';
import { HttpError } from '../middleware/errors.js';

export const filesRouter = Router();

/** GET /api/files/{id}/info : nom, type, taille et nombre de morceaux */
filesRouter.get('/:id/info', async (req, res) => {
  const meta = await readFileMeta(String(req.params.id));
  if (!meta) throw new HttpError(404, 'Fichier introuvable');
  res.json({ name: meta.name, mime: meta.mime, size: meta.size, chunks: meta.chunks });
});

/** GET /api/files/{id}/chunk/{n} : un morceau brut (fichiers trop gros pour une seule réponse) */
filesRouter.get('/:id/chunk/:n', async (req, res) => {
  const body = await readFileChunk(String(req.params.id), Number(req.params.n));
  if (!body) throw new HttpError(404, 'Morceau introuvable');
  res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
  res.setHeader('Content-Type', 'application/octet-stream');
  res.send(body);
});

/** GET /api/files/{id} : renvoie le fichier décodé depuis Firestore */
filesRouter.get('/:id', async (req, res) => {
  const info = await readFileMeta(String(req.params.id));
  if (info && info.size > DIRECT_MAX_BYTES) {
    throw new HttpError(413, 'Fichier volumineux : ouvrez-le depuis le site, il sera téléchargé en plusieurs parties');
  }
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
