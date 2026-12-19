import { trackCart } from '../lib/track';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Product, QuantityTier } from '../lib/types';
import { optionsDelta, round2, tierBasePrice } from '../lib/pricing';
import { useMeta } from './MetaContext';

export interface CartItem {
  key: string;
  productId: string;
  slug: string;
  name: string;
  categoryId?: string;
  image?: string;
  options: Record<string, string>;
  customText?: string;
  customImageUrl?: string;
  qty: number;
  minQty: number;
  basePrice: number;
  tiers: QuantityTier[];
  optionsDelta: number;
}

interface AddInput {
  product: Product;
  qty: number;
  options: Record<string, string>;
  customText?: string;
  customImageUrl?: string;
}

interface CartContextValue {
  items: CartItem[];
  count: number;
  subtotal: number;
  shipping: number;
  total: number;
  add: (input: AddInput) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  /** remet à jour prix, paliers et options des articles avec les produits actuels du catalogue */
  sync: (products: Product[]) => void;
  unitPriceOf: (item: CartItem) => number;
}

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = 'sm_cart_v1';

const unitPriceOf = (i: CartItem) => round2(tierBasePrice(i.basePrice, i.tiers, i.qty) + i.optionsDelta);

export function CartProvider({ children }: { children: ReactNode }) {
  const meta = useMeta();
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items]);

  const value = useMemo<CartContextValue>(() => {
    const subtotal = round2(items.reduce((s, i) => s + unitPriceOf(i) * i.qty, 0));
    const shipping = items.length === 0 || subtotal >= meta.freeShippingThreshold ? 0 : meta.shippingFee;
    return {
      items,
      count: items.reduce((s, i) => s + i.qty, 0),
      subtotal,
      shipping,
      total: round2(subtotal + shipping),
      unitPriceOf,
      add: ({ product, qty, options, customText, customImageUrl }) => {
        trackCart(product.id);
        const key = [product.id, JSON.stringify(options), customText ?? '', customImageUrl ?? ''].join('|');
        setItems((prev) => {
          const existing = prev.find((i) => i.key === key);
          if (existing)
            return prev.map((i) =>
              i.key === key
                ? { ...i, qty: i.qty + qty, basePrice: product.basePrice, tiers: product.quantityTiers, optionsDelta: optionsDelta(product, options) }
                : i,
            );
          return [
            ...prev,
            {
              key,
              productId: product.id,
              slug: product.slug,
              name: product.name,
              categoryId: product.categoryId,
              image: product.images[0],
              options,
              customText,
              customImageUrl,
              qty,
              minQty: product.minQty ?? 1,
              basePrice: product.basePrice,
              tiers: product.quantityTiers,
              optionsDelta: optionsDelta(product, options),
            },
          ];
        });
      },
      setQty: (key, qty) =>
        setItems((prev) => prev.map((i) => (i.key === key ? { ...i, qty: Math.max(i.minQty, qty) } : i))),
      remove: (key) => setItems((prev) => prev.filter((i) => i.key !== key)),
      clear: () => setItems([]),
      sync: (products) =>
        setItems((prev) => {
          let changed = false;
          const next = prev.map((i) => {
            const p = products.find((x) => x.id === i.productId);
            if (!p) return i;
            const fresh = {
              ...i,
              name: p.name,
              basePrice: p.basePrice,
              tiers: p.quantityTiers ?? [],
              minQty: p.minQty ?? 1,
              optionsDelta: optionsDelta(p, i.options),
            };
            fresh.qty = Math.max(fresh.minQty, i.qty);
            if (JSON.stringify(fresh) !== JSON.stringify(i)) changed = true;
            return fresh;
          });
          return changed ? next : prev;
        }),
    };
  }, [items, meta]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart doit être utilisé dans CartProvider');
  return ctx;
}
