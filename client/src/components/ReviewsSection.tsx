import { Container } from 'react-bootstrap';

/** Service concerné par l'avis : libellé et couleur du badge. */
const TAGS = {
  sublimation: { label: 'Sublimation', tone: 'pink' },
  '3d': { label: 'Impression 3D', tone: 'violet' },
  textile: { label: 'Textile', tone: 'blue' },
  papier: { label: 'Carterie', tone: 'green' },
  grand: { label: 'Grand format', tone: 'orange' },
  goodies: { label: 'Goodies', tone: 'cyan' },
} as const;

type TagKey = keyof typeof TAGS;

interface Review {
  name: string;
  role: string;
  rating: number;
  tag: TagKey;
  text: string;
}

/**
 * Avis affichés sur l'accueil.
 * Textes d'exemple : à remplacer par les vrais avis de vos clients.
 */
const REVIEWS: Review[] = [
  { name: 'Salma Bennani', role: 'Rabat', rating: 5, tag: 'sublimation', text: 'Mug et coussin photo reçus en 2 jours, qualité impeccable. Ma mère a adoré !' },
  { name: 'Youssef Amrani', role: 'Ingénieur, Casablanca', rating: 5, tag: '3d', text: 'Pièces imprimées en PETG pour mon prototype, précises et livrées rapidement. Très bon suivi du fichier STL.' },
  { name: 'Atlas Events', role: 'Agence événementielle, Marrakech', rating: 5, tag: 'textile', text: '300 t-shirts et tote bags pour notre événement, devis rapide et rendu pro. On recommande sans hésiter.' },
  { name: 'Karim El Fassi', role: 'Gérant, Fès', rating: 5, tag: 'papier', text: 'Cartes de visite et flyers très propres, couleurs fidèles à notre logo. Le bon à tirer m’a rassuré.' },
  { name: 'Nadia Chraibi', role: 'Kénitra', rating: 4, tag: 'goodies', text: 'Porte-clés et gourdes personnalisés pour l’anniversaire de mon fils, tout le monde était content.' },
  { name: 'Mehdi Tazi', role: 'Restaurateur, Tanger', rating: 5, tag: 'grand', text: 'Bâche et roll-up livrés à temps pour l’ouverture. Impression nette, même de loin.' },
  { name: 'Imane Rachidi', role: 'Agadir', rating: 5, tag: 'sublimation', text: 'Puzzle photo offert pour un mariage : finition superbe et emballage soigné. Merci !' },
  { name: 'Omar Lahlou', role: 'Commerçant, Salé', rating: 4, tag: 'textile', text: 'Polos brodés pour mon équipe, bon rapport qualité-prix. Petite attente sur la livraison mais résultat top.' },
  { name: 'Hamza Ouazzani', role: 'Étudiant, Meknès', rating: 5, tag: '3d', text: 'Maquette de projet imprimée en 3D en un temps record. Le prix affiché tout de suite, c’est pratique.' },
  { name: 'Sara Benjelloun', role: 'Oujda', rating: 5, tag: 'goodies', text: 'Stickers et magnets pour ma petite boutique, découpe parfaite. Je repasse commande bientôt.' },
  { name: 'Rachid Alaoui', role: 'Enseignant, Tétouan', rating: 5, tag: 'papier', text: 'Diplômes et marque-pages imprimés pour la fin d’année de mes élèves. Rapide et soigné.' },
];

const AVATAR_COLORS = ['#c8860d', '#e11d48', '#0d9488', '#16a34a', '#7c3aed', '#db2777', '#2563eb', '#ea580c', '#0891b2'];

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

function Stars({ value }: { value: number }) {
  return (
    <span className="rv-stars" aria-label={`${value} sur 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <i key={i} className={`bi bi-star-fill${i <= value ? '' : ' is-off'}`} />
      ))}
    </span>
  );
}

function ReviewCard({ review, index }: { review: Review; index: number }) {
  const tag = TAGS[review.tag];
  return (
    <article className="rv-card">
      <div className="rv-card-top">
        <Stars value={review.rating} />
        <span className={`rv-tag tone-${tag.tone}`}>{tag.label}</span>
      </div>
      <p className="rv-text">{review.text}</p>
      <div className="rv-author">
        <span className="rv-avatar" style={{ background: AVATAR_COLORS[index % AVATAR_COLORS.length] }}>
          {initials(review.name)}
        </span>
        <span>
          <strong>{review.name}</strong>
          <small>{review.role}</small>
        </span>
      </div>
    </article>
  );
}

/** Une rangée qui défile en boucle (la liste est doublée pour un raccord invisible). */
function Row({ items, offset, reverse }: { items: Review[]; offset: number; reverse?: boolean }) {
  return (
    <div className="rv-row">
      <div className={`rv-track${reverse ? ' is-reverse' : ''}`}>
        {[0, 1].map((copy) =>
          items.map((r, i) => (
            <div key={`${copy}-${i}`} className="rv-slot" aria-hidden={copy === 1 || undefined}>
              <ReviewCard review={r} index={offset + i} />
            </div>
          )),
        )}
      </div>
    </div>
  );
}

export default function ReviewsSection() {
  const avg = REVIEWS.reduce((s, r) => s + r.rating, 0) / REVIEWS.length;
  const half = Math.ceil(REVIEWS.length / 2);
  const first = REVIEWS.slice(0, half);
  const second = REVIEWS.slice(half);

  return (
    <section className="rv-section">
      <Container className="text-center">
        <h2 className="section-title">
          <span className="eyebrow">Avis clients</span>
          Ils nous recommandent
        </h2>
        <p className="text-muted mb-3">La confiance de nos clients est notre meilleure publicité.</p>
        <div className="rv-score">
          <Stars value={Math.round(avg)} />
          <strong>{avg.toFixed(1).replace('.', ',')}/5</strong>
          <span>· {REVIEWS.length} avis</span>
        </div>
      </Container>
      <div className="rv-rows">
        <Row items={first} offset={0} />
        <Row items={second} offset={half} reverse />
      </div>
    </section>
  );
}
