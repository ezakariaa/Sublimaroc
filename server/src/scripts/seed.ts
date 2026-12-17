/**
 * Remplit la base (Firestore ou démo) avec le catalogue d'exemple.
 *   npm run seed            -> refuse si des produits existent déjà
 *   npm run seed -- --force -> ajoute quand même
 */
import { store } from '../lib/store.js';
import { firebaseEnabled } from '../lib/firebase.js';
import { seedDatabase } from './seedData.js';

const existing = await store.list('products');
if (existing.length && !process.argv.includes('--force')) {
  console.log(`⚠️  ${existing.length} produit(s) déjà présents. Relancez avec --force pour ajouter le catalogue.`);
  process.exit(0);
}
await seedDatabase();
console.log(`✅ Catalogue d'exemple ajouté (${firebaseEnabled ? 'Firestore' : 'base démo'})`);
process.exit(0);
