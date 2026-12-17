// API SubliMaroc en fonction Netlify : le même serveur Express qu'en local, compilé dans server/dist.
import serverless from 'serverless-http';
import { app, ready } from '../../server/dist/app.js';

const PREFIX = '/.netlify/functions/api';

const run = serverless(app, {
  // Réponses binaires (images, fichiers) : encodées en base64 pour Netlify, JSON laissé tel quel
  binary: (headers) => !/json|text|html/.test(String(headers['content-type'] ?? '')),
  request(req) {
    // /api/* est redirigé vers la fonction : on rend à Express le chemin qu'il connaît
    if (req.url.startsWith(PREFIX)) req.url = '/api' + req.url.slice(PREFIX.length);
    // serverless-http marque la requête comme déjà lue : express.json() (Express 5) ne la décode
    // plus. On décode donc le JSON ici ; les envois de fichiers (multipart) restent lus par multer.
    if (Buffer.isBuffer(req.body)) {
      const type = String(req.headers['content-type'] ?? '');
      if (type.includes('application/json')) {
        const text = req.body.toString('utf8');
        try {
          req.body = text ? JSON.parse(text) : {};
        } catch {
          req.body = undefined;
        }
      } else if (!type.includes('multipart/')) {
        req.body = undefined;
      }
    }
  },
});

export const handler = async (event, context) => {
  await ready;
  return run(event, context);
};
