import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Query } from 'firebase-admin/firestore';
import { adminDb, firebaseEnabled } from './firebase.js';

type Doc = Record<string, unknown> & { id: string };
type Where = [field: string, value: unknown][];

/**
 * Accès aux données. En production : Firestore. Sans identifiants Firebase :
 * une base JSON locale (server/.data/db.json) pour développer immédiatement.
 */
export interface Store {
  list<T>(col: string, where?: Where): Promise<T[]>;
  get<T>(col: string, id: string): Promise<T | null>;
  create<T extends object>(col: string, data: T, id?: string): Promise<T & { id: string }>;
  update(col: string, id: string, data: Record<string, unknown>): Promise<void>;
  remove(col: string, id: string): Promise<void>;
  /** Compteur atomique (numéros de commande / devis) */
  nextSequence(name: string): Promise<number>;
}

class FirestoreStore implements Store {
  private get db() {
    return adminDb();
  }
  async list<T>(col: string, where: Where = []): Promise<T[]> {
    let q: Query = this.db.collection(col);
    for (const [f, v] of where) q = q.where(f, '==', v);
    const snap = await q.get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  }
  async get<T>(col: string, id: string): Promise<T | null> {
    const d = await this.db.collection(col).doc(id).get();
    return d.exists ? ({ id: d.id, ...d.data() } as T) : null;
  }
  async create<T extends object>(col: string, data: T, id?: string) {
    const ref = id ? this.db.collection(col).doc(id) : this.db.collection(col).doc();
    const { id: _ignored, ...rest } = data as T & { id?: string };
    await ref.set(stripUndefined(rest));
    return { ...(rest as T), id: ref.id };
  }
  async update(col: string, id: string, data: Record<string, unknown>) {
    const { id: _ignored, ...rest } = data;
    await this.db.collection(col).doc(id).update(stripUndefined(rest));
  }
  async remove(col: string, id: string) {
    await this.db.collection(col).doc(id).delete();
  }
  async nextSequence(name: string) {
    const ref = this.db.collection('counters').doc(name);
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const value = ((snap.data()?.value as number | undefined) ?? 0) + 1;
      tx.set(ref, { value });
      return value;
    });
  }
}

/** Firestore refuse les champs `undefined` */
function stripUndefined<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

class JsonFileStore implements Store {
  private data: Record<string, Record<string, Doc>> = {};
  constructor(private file: string) {
    if (existsSync(file)) this.data = JSON.parse(readFileSync(file, 'utf8'));
  }
  private save() {
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(this.file, JSON.stringify(this.data, null, 2));
  }
  private col(name: string) {
    return (this.data[name] ??= {});
  }
  isEmpty() {
    return Object.keys(this.data).length === 0;
  }
  async list<T>(col: string, where: Where = []): Promise<T[]> {
    return Object.values(this.col(col))
      .filter((d) => where.every(([f, v]) => d[f] === v))
      .map((d) => structuredClone(d) as unknown as T);
  }
  async get<T>(col: string, id: string): Promise<T | null> {
    const d = this.col(col)[id];
    return d ? (structuredClone(d) as unknown as T) : null;
  }
  async create<T extends object>(col: string, data: T, id?: string) {
    const docId = id ?? randomUUID().replace(/-/g, '').slice(0, 20);
    const doc = { ...stripUndefined(data), id: docId } as T & { id: string };
    this.col(col)[docId] = doc as unknown as Doc;
    this.save();
    return doc;
  }
  async update(col: string, id: string, data: Record<string, unknown>) {
    const existing = this.col(col)[id];
    if (!existing) throw new Error('Document introuvable');
    this.col(col)[id] = { ...existing, ...stripUndefined(data), id };
    this.save();
  }
  async remove(col: string, id: string) {
    delete this.col(col)[id];
    this.save();
  }
  async nextSequence(name: string) {
    const counters = this.col('counters');
    const value = ((counters[name]?.value as number | undefined) ?? 0) + 1;
    counters[name] = { id: name, value };
    this.save();
    return value;
  }
}

export const DEMO_DB_FILE = resolve(process.cwd(), '.data/db.json');

export const store: Store = firebaseEnabled ? new FirestoreStore() : new JsonFileStore(DEMO_DB_FILE);

export const isDemoStoreEmpty = () => store instanceof JsonFileStore && store.isEmpty();
