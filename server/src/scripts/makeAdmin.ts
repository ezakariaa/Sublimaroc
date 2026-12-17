/**
 * Donne le rôle administrateur à un compte Firebase existant :
 * met role = "admin" dans users/{email}.
 *   npm run make-admin -- email@exemple.com
 * (Équivalent : modifier le champ `role` du document dans la console Firestore.)
 */
import { adminAuth, firebaseEnabled } from '../lib/firebase.js';
import { setRole, upsertUser } from '../lib/users.js';

const email = process.argv[2];
if (!firebaseEnabled) {
  console.error('Firebase n’est pas configuré (server/.env). En mode démo, utilisez « Connexion admin démo ».');
  process.exit(1);
}
if (!email) {
  console.error('Usage : npm run make-admin -- email@exemple.com');
  process.exit(1);
}
const user = await adminAuth().getUserByEmail(email);
await upsertUser({
  uid: user.uid,
  email,
  displayName: user.displayName,
  photoURL: user.photoURL,
  provider: user.providerData[0]?.providerId,
});
await setRole(email, 'admin');
console.log(`✅ ${email} est maintenant administrateur (users/${email.toLowerCase()}.role = "admin").`);
process.exit(0);
