import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import type { Category, Subcategory } from './types';

/** Chargement simple d'une ressource API, avec rechargement manuel */
export function useFetch<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .get<T>(path)
      .then((d) => !cancelled && setData(d))
      .catch((e: Error) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, reload, setData };
}

let categoriesCache: Promise<Category[]> | null = null;

/** Catégories publiques, chargées une seule fois par session */
export function useCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  useEffect(() => {
    categoriesCache ??= api.get<Category[]>('/categories').catch((e) => {
      categoriesCache = null;
      throw e;
    });
    categoriesCache.then(setCategories).catch(() => undefined);
  }, []);
  return categories;
}

export function invalidateCategories() {
  categoriesCache = null;
}

let subcategoriesCache: Promise<Subcategory[]> | null = null;

/** Sous-catégories publiques (visibles), chargées une seule fois par session */
export function useSubcategories() {
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  useEffect(() => {
    subcategoriesCache ??= api.get<Subcategory[]>('/subcategories').catch((e) => {
      subcategoriesCache = null;
      throw e;
    });
    subcategoriesCache.then(setSubcategories).catch(() => undefined);
  }, []);
  return subcategories;
}

export function invalidateSubcategories() {
  subcategoriesCache = null;
}
