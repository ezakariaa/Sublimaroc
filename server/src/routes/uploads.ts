import { extname } from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { PART_BYTES, fileUrlFor, finishUpload, saveFile, saveUploadPart, startUpload } from '../lib/files.js';
import { ALLOWED_EXTENSIONS } from '../lib/uploads.js';
import { HttpError } from '../middleware/errors.js';

export const uploadsRouter = Router();

/** Fichiers des clients (logos, PDF, STL…) : conservés tels quels, découpés si besoin */
const MAX_CUSTOMER_BYTES = 20 * 1024 * 1024;
/** Images du site (produits, catégories) : réduites dans le navigateur, un seul document Firestore */
const MAX_SITE_IMAGE_BYTES = 700 * 1024;
const SITE_IMAGE_EXT = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_CUSTOMER_BYTES },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_EXTENSIONS.includes(extname(file.originalname).toLowerCase())) return cb(null, true);
    cb(new HttpError(400, `Format non accepté. Formats : ${ALLOWED_EXTENSIONS.join(', ')}`));
  },
});

const FOLDERS = ['customizations', 'quotes', 'products', 'categories', 'suppliers', 'banners'];
const ADMIN_FOLDERS = ['products', 'categories', 'suppliers', 'banners'];

/** POST /api/uploads?folder=customizations  (champ "file") → { url: "/api/files/{id}" } */
uploadsRouter.post('/', upload.single('file'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Aucun fichier reçu');
  let folder = String(req.query.folder ?? 'customizations');
  if (!FOLDERS.includes(folder)) folder = 'customizations';
  if (ADMIN_FOLDERS.includes(folder)) {
    if (!req.user?.admin) throw new HttpError(403, 'Réservé aux administrateurs');
    if (!SITE_IMAGE_EXT.includes(extname(req.file.originalname).toLowerCase())) {
      throw new HttpError(400, 'Image attendue : PNG, JPG, WebP ou GIF');
    }
    if (req.file.size > MAX_SITE_IMAGE_BYTES) throw new HttpError(413, 'Image trop lourde (700 Ko maximum après réduction)');
  }
  const saved = await saveFile(req.file.buffer, req.file.originalname, folder);
  res.status(201).json({ url: fileUrlFor(saved.id), name: req.file.originalname, size: saved.size });
});

/* ---------------- Envoi en plusieurs parties (fichiers de plus de ~3 Mo) ---------------- */

const startSchema = z.object({
  name: z.string().trim().min(1).max(200),
  size: z.number().int().positive().max(MAX_CUSTOMER_BYTES, 'Fichier trop lourd (20 Mo maximum)'),
  folder: z.string().optional(),
});

/** POST /api/uploads/start { name, size, folder } → { id, partBytes, parts } */
uploadsRouter.post('/start', async (req, res) => {
  const body = startSchema.parse(req.body);
  if (!ALLOWED_EXTENSIONS.includes(extname(body.name).toLowerCase())) {
    throw new HttpError(400, `Format non accepté. Formats : ${ALLOWED_EXTENSIONS.join(', ')}`);
  }
  let folder = body.folder ?? 'customizations';
  if (!FOLDERS.includes(folder)) folder = 'customizations';
  // Les images du site sont réduites à moins de 700 Ko : elles n'ont jamais besoin de ce chemin
  if (ADMIN_FOLDERS.includes(folder)) throw new HttpError(413, 'Image trop lourde (700 Ko maximum après réduction)');
  res.status(201).json(await startUpload(body.name, body.size, folder));
});

const partUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: PART_BYTES } });

/** POST /api/uploads/{id}/part?index=n  (champ "file") */
uploadsRouter.post('/:id/part', partUpload.single('file'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Aucune donnée reçue');
  const error = await saveUploadPart(String(req.params.id), Number(req.query.index), req.file.buffer);
  if (error) throw new HttpError(400, error);
  res.json({ ok: true });
});

/** POST /api/uploads/{id}/finish → { url, name, size } */
uploadsRouter.post('/:id/finish', async (req, res) => {
  const saved = await finishUpload(String(req.params.id));
  if (typeof saved === 'string') throw new HttpError(400, saved);
  res.status(201).json({ url: fileUrlFor(saved.id), name: saved.name, size: saved.size });
});
