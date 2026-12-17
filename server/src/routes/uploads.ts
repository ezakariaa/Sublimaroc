import { extname } from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { fileUrlFor, saveFile } from '../lib/files.js';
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

const FOLDERS = ['customizations', 'quotes', 'products', 'categories'];
const ADMIN_FOLDERS = ['products', 'categories'];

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
