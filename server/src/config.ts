import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173').split(','),
  isProd: process.env.NODE_ENV === 'production',
  serviceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT || undefined,
  serviceAccountPath: process.env.GOOGLE_APPLICATION_CREDENTIALS || undefined,
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET || undefined,
  whatsapp: process.env.WHATSAPP_NUMBER ?? '212600000000',
  shippingFee: Number(process.env.SHIPPING_FEE ?? 35),
  freeShippingThreshold: Number(process.env.FREE_SHIPPING_THRESHOLD ?? 400),
};
