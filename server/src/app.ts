import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import { firebaseEnabled } from './lib/firebase.js';
import { isDemoStoreEmpty } from './lib/store.js';
import { LOCAL_UPLOAD_DIR } from './lib/uploads.js';
import { optionalAuth } from './middleware/auth.js';
import { errorHandler } from './middleware/errors.js';
import { categoriesRouter } from './routes/categories.js';
import { productsRouter } from './routes/products.js';
import { ordersRouter } from './routes/orders.js';
import { quotesRouter } from './routes/quotes.js';
import { uploadsRouter } from './routes/uploads.js';
import { filesRouter } from './routes/files.js';
import { adminRouter } from './routes/admin.js';
import { usersRouter } from './routes/users.js';
import { optionsRouter } from './routes/options.js';
import { subcategoriesRouter } from './routes/subcategories.js';
import { suppliersRouter } from './routes/suppliers.js';
import { purchasesRouter } from './routes/purchases.js';
import { stockRouter } from './routes/stock.js';
import { messagesRouter } from './routes/messages.js';
import { bannersRouter } from './routes/banners.js';
import { carriersRouter } from './routes/carriers.js';
import { paymentMethodsRouter } from './routes/paymentMethods.js';
import { marketingRouter, trackRouter } from './routes/marketing.js';
import { setRole, upsertUser } from './lib/users.js';
import { seedDatabase } from './scripts/seedData.js';

export const app = express();

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' }, contentSecurityPolicy: false }));
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json({ limit: '1mb' }));
app.use(optionalAuth);

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.get('/api/meta', (_req, res) =>
  res.json({
    demoMode: !firebaseEnabled,
    whatsapp: config.whatsapp,
    shippingFee: config.shippingFee,
    freeShippingThreshold: config.freeShippingThreshold,
  }),
);
app.use('/api/categories', categoriesRouter);
app.use('/api/products', productsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/quotes', quotesRouter);
app.use('/api/uploads', uploadsRouter);
app.use('/api/files', filesRouter);
app.use('/api/users', usersRouter);
app.use('/api/options', optionsRouter);
app.use('/api/subcategories', subcategoriesRouter);
app.use('/api/suppliers', suppliersRouter);
app.use('/api/purchases', purchasesRouter);
app.use('/api/stock', stockRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/banners', bannersRouter);
app.use('/api/carriers', carriersRouter);
app.use('/api/payment-methods', paymentMethodsRouter);
app.use('/api/track', trackRouter);
app.use('/api/admin/marketing', marketingRouter);
app.use('/api/admin', adminRouter);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Route inconnue' }));

if (!firebaseEnabled) app.use('/uploads', express.static(LOCAL_UPLOAD_DIR));

// En production, le serveur Node sert aussi le site React compilé
const clientDist = resolve(process.cwd(), '../client/dist');
if (existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(resolve(clientDist, 'index.html')));
}

app.use(errorHandler);

/**
 * Initialisation (base démo, compte admin démo). Exportée sous forme de promesse : le serveur local
 * et la fonction Netlify l'attendent avant de traiter la première requête.
 */
export const ready: Promise<void> = (async () => {
  if (isDemoStoreEmpty()) {
    await seedDatabase();
    console.log('📦 Base démo initialisée avec le catalogue d’exemple');
  }
  if (!firebaseEnabled) {
    // Compte administrateur du mode démo, toujours présent dans la collection users
    await upsertUser({ uid: 'demo-admin', email: 'admin@demo.local', displayName: 'Admin démo', provider: 'demo' });
    await setRole('admin@demo.local', 'admin');
  }
})();
