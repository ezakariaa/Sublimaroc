import { app, ready } from './app.js';
import { config } from './config.js';
import { firebaseEnabled } from './lib/firebase.js';

await ready;

app.listen(config.port, () => {
  console.log(`🚀 API SubliMaroc sur http://localhost:${config.port}`);
  console.log(
    firebaseEnabled
      ? '🔥 Firestore connecté'
      : '🧪 MODE DÉMO : base locale server/.data/db.json (configurez Firebase dans server/.env)',
  );
});
