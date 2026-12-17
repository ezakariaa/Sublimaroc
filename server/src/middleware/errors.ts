import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { PricingError } from '../lib/pricing.js';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: 'Données invalides', details: err.flatten().fieldErrors });
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err instanceof PricingError) return res.status(400).json({ error: err.message });
  const e = err as { code?: string };
  if (e?.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Fichier trop volumineux (max 50 Mo)' });
  console.error(err);
  res.status(500).json({ error: 'Erreur serveur' });
}
