import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '../lib/api';
import type { ShopMeta } from '../lib/types';

const DEFAULT_META: ShopMeta = {
  demoMode: false,
  whatsapp: '212600000000',
  shippingFee: 35,
  freeShippingThreshold: 400,
};

const MetaContext = createContext<ShopMeta>(DEFAULT_META);

/** Paramètres boutique fournis par l'API (WhatsApp, livraison, mode démo) */
export function MetaProvider({ children }: { children: ReactNode }) {
  const [meta, setMeta] = useState(DEFAULT_META);
  useEffect(() => {
    api.get<ShopMeta>('/meta').then(setMeta).catch(() => undefined);
  }, []);
  return <MetaContext.Provider value={meta}>{children}</MetaContext.Provider>;
}

export const useMeta = () => useContext(MetaContext);
