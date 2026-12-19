import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useFetch } from '../lib/hooks';
import { formatDate, formatPrice } from '../lib/format';
import type { Order, Quote } from '../lib/types';
import { Avatar, RoleBadge, ShortcutCard, ShortcutGroup, type Shortcut } from '../components/espace/EspaceUI';
import ProfileModal from '../components/espace/ProfileModal';

interface AdminStats {
  revenueMonth: number;
  pendingOrders: number;
  newQuotes: number;
  usersCount: number;
  optionsCount?: number;
  bannersActive?: number;
  purchasesMonth?: number;
  purchasesCount?: number;
  stockItems?: number;
  stockAlerts?: number;
  carriersActive?: number;
  carriersCount?: number;
  paymentMethodsActive?: number;
  paymentMethodsCount?: number;
  messagesToSend?: number;
  messagesSent?: number;
  productsCount: number;
  activeProducts: number;
  shopProducts?: number;
  printProducts?: number;
  ordersCount: number;
}

/** « 1 produit », « 12 produits » */
const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n > 1 ? many : word}`;

export default function EspacePage() {
  const { user, profile, loading, logout } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();
  const [showEdit, setShowEdit] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const isAdmin = Boolean(user?.admin);

  const stats = useFetch<AdminStats>(isAdmin ? `/admin/stats?r=${refreshKey}` : null);
  const orders = useFetch<Order[]>(user && !isAdmin ? '/orders/mine' : null);
  const quotes = useFetch<Quote[]>(user && !isAdmin ? '/quotes/mine' : null);

  useEffect(() => {
    document.title = `${isAdmin ? 'Espace Administrateur' : 'Espace Client'} — SubliMaroc`;
  }, [isAdmin]);

  if (loading) {
    return (
      <div className="espace">
        <div className="espace-container espace-muted">Chargement de votre espace…</div>
      </div>
    );
  }
  if (!user) return <Navigate to="/connexion" state={{ from: '/espace' }} replace />;

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const s = stats.data;
  const myOrders = orders.data ?? [];
  const inProgress = myOrders.filter((o) => !['delivered', 'cancelled'].includes(o.status)).length;
  const myQuotes = quotes.data ?? [];
  const answeredQuotes = myQuotes.filter((q) => q.status === 'quoted').length;
  const name = profile?.displayName || user.displayName || '';

  const accountShortcuts: Shortcut[] = [
    { icon: 'bi-person', title: 'Mon profil', text: 'Coordonnées et adresse de livraison.', onClick: () => setShowEdit(true) },
    isAdmin
      ? { icon: 'bi-shop', title: 'Voir la boutique', text: 'Ouvrir le site tel que le voient vos clients.', to: '/' }
      : { icon: 'bi-whatsapp', title: 'Nous contacter', text: 'Une question ? Écrivez-nous, réponse rapide.', to: '/contact' },
  ];

  const clientGroups = {
    shop: [
      {
        icon: 'bi-receipt',
        title: 'Mes commandes',
        text: inProgress ? `${inProgress} commande(s) en cours de traitement.` : 'Historique et suivi de vos commandes.',
        badge: myOrders.length ? plural(myOrders.length, 'commande') : undefined,
        to: '/espace/commandes',
      },
      {
        icon: 'bi-bag',
        title: 'Mon panier',
        text: cart.count ? `${formatPrice(cart.total)} · prêt à être commandé.` : 'Votre panier est vide pour le moment.',
        badge: cart.count ? `${cart.count} article${cart.count > 1 ? 's' : ''}` : undefined,
        to: '/panier',
      },
      { icon: 'bi-truck', title: 'Suivre une commande', text: 'Avec votre numéro de commande et votre téléphone.', to: '/suivi' },
    ],
    print: [
      {
        icon: 'bi-file-earmark-text',
        title: 'Mes devis',
        text: answeredQuotes ? `${answeredQuotes} devis reçu(s), à consulter.` : 'Vos demandes de devis et leur réponse.',
        badge: answeredQuotes ? `${answeredQuotes} reçu${answeredQuotes > 1 ? 's' : ''}` : myQuotes.length ? plural(myQuotes.length, 'demande') : undefined,
        to: '/espace/devis',
      },
      { icon: 'bi-box', title: 'Devis impression 3D', text: 'Déposez un fichier STL : prix estimé instantanément.', to: '/impression-3d' },
      { icon: 'bi-briefcase', title: 'Devis professionnel', text: 'Grandes quantités, goodies, signalétique.', to: '/devis' },
    ],
  } satisfies Record<string, Shortcut[]>;

  const adminGroups = {
    finance: [
      {
        icon: 'bi-receipt',
        title: 'Commandes',
        text: s?.pendingOrders ? `${s.pendingOrders} commande(s) à confirmer.` : 'Confirmer, produire, expédier : suivez chaque commande.',
        badge: s?.pendingOrders ? `${s.pendingOrders} en attente` : s?.ordersCount ? plural(s.ordersCount, 'commande') : undefined,
        to: '/admin/commandes',
      },
      {
        icon: 'bi-chat-square-text',
        title: 'Devis & messages',
        text: s?.newQuotes ? `${s.newQuotes} nouvelle(s) demande(s) à traiter.` : 'Demandes de devis, fichiers 3D et messages de contact.',
        badge: s?.newQuotes ? `${s.newQuotes} nouveau${s.newQuotes > 1 ? 'x' : ''}` : undefined,
        to: '/admin/devis',
      },
      {
        icon: 'bi-graph-up-arrow',
        title: 'Statistiques',
        text: 'Chiffre d’affaires, ventes des 30 derniers jours.',
        badge: s ? `${formatPrice(s.revenueMonth)} ce mois` : undefined,
        to: '/admin/statistiques',
      },
      {
        icon: 'bi-megaphone',
        title: 'SEO & marketing',
        text: 'Référencement Google, optimisation des fiches produits, fréquentation et campagnes.',
        to: '/admin/marketing',
      },
      {
        icon: 'bi-cart-check',
        title: 'Achats & fournisseurs',
        text: 'Produits et consommables achetés : prix d’achat, quantités, fournisseurs.',
        badge: s?.purchasesMonth ? `${formatPrice(s.purchasesMonth)} ce mois` : s?.purchasesCount ? plural(s.purchasesCount, 'achat') : undefined,
        to: '/admin/achats',
      },
      {
        icon: 'bi-boxes',
        title: 'Stock',
        text: s?.stockAlerts ? `${s.stockAlerts} article(s) en stock bas ou en rupture.` : 'Quantités disponibles, sorties, inventaires et alertes de stock bas.',
        badge: s?.stockAlerts ? `${s.stockAlerts} alerte${s.stockAlerts > 1 ? 's' : ''}` : s?.stockItems ? `${s.stockItems} article${s.stockItems > 1 ? 's' : ''}` : undefined,
        to: '/admin/stock',
      },
    ],
    catalog: [
      {
        icon: 'bi-bag-check',
        title: 'Produits boutique',
        text: 'Articles prêts à vendre : déjà fabriqués ou déjà personnalisés.',
        badge: s?.shopProducts ? plural(s.shopProducts, 'produit') : undefined,
        to: '/admin/produits/boutique',
      },
      {
        icon: 'bi-printer',
        title: 'Produits à imprimer',
        text: 'Supports proposés à l’impression : le client envoie son texte ou son visuel.',
        badge: s?.printProducts ? plural(s.printProducts, 'produit') : undefined,
        to: '/admin/produits/impression',
      },
      { icon: 'bi-tags', title: 'Catégories', text: 'Univers de la boutique, ordre et visibilité.', to: '/admin/categories' },
      {
        icon: 'bi-sliders',
        title: 'Options',
        text: 'Couleurs, tailles, finitions : un titre et ses valeurs, réutilisables.',
        badge: s?.optionsCount ? plural(s.optionsCount, 'option') : undefined,
        to: '/admin/options',
      },
    ],
    admin: [
      {
        icon: 'bi-people',
        title: 'Utilisateurs',
        text: 'Comptes inscrits et rôles (client ou administrateur).',
        badge: s?.usersCount ? plural(s.usersCount, 'inscrit') : undefined,
        to: '/admin/utilisateurs',
      },
      {
        icon: 'bi-window-stack',
        title: 'Bannières hero',
        text: 'Grand bandeau de l’accueil : tag, titres, description et image de fond.',
        badge: s?.bannersActive ? `${s.bannersActive} affichée${s.bannersActive > 1 ? 's' : ''}` : undefined,
        to: '/admin/bannieres',
      },
      {
        icon: 'bi-whatsapp',
        title: 'Messages clients',
        text: 'Messages envoyés au client à chaque étape : confirmation, production, expédition, livraison.',
        badge: s?.messagesToSend ? `${s.messagesToSend} à envoyer` : s?.messagesSent ? plural(s.messagesSent, 'envoyé') : undefined,
        to: '/admin/messages',
      },
      {
        icon: 'bi-truck',
        title: 'Transporteurs & livraison',
        text: 'Transporteurs et prix de livraison par zone et par ville, délais et livraison gratuite.',
        badge: s?.carriersActive
          ? `${s.carriersActive} actif${s.carriersActive > 1 ? 's' : ''}`
          : s?.carriersCount
            ? plural(s.carriersCount, 'transporteur')
            : undefined,
        to: '/admin/livraison',
      },
      {
        icon: 'bi-wallet2',
        title: 'Modes de paiement',
        text: 'Moyens de paiement proposés à la commande : à la livraison, virement, Cash Plus… avec RIB et instructions.',
        badge: s?.paymentMethodsActive
          ? `${s.paymentMethodsActive} proposé${s.paymentMethodsActive > 1 ? 's' : ''}`
          : s?.paymentMethodsCount
            ? plural(s.paymentMethodsCount, 'mode')
            : undefined,
        to: '/admin/paiement',
      },
    ],
  } satisfies Record<string, Shortcut[]>;

  return (
    <div className="espace">
      <div className="espace-container">
        {/* En-tête */}
        <div className="espace-head">
          <div>
            <h1>{isAdmin ? 'Espace Administrateur' : 'Espace Client'}</h1>
            <p>
              {isAdmin
                ? 'Gérez la boutique : commandes, devis, catalogue et utilisateurs.'
                : `Bienvenue${name ? ` ${name.split(' ')[0]}` : ''} ! Retrouvez vos commandes, vos devis et votre profil.`}
            </p>
          </div>
          <div className="espace-head-actions">
            {isAdmin && (
              <button type="button" className="espace-icon-btn" title="Actualiser" aria-label="Actualiser" onClick={() => setRefreshKey((k) => k + 1)}>
                <i className="bi bi-arrow-clockwise" />
              </button>
            )}
            <button type="button" className="espace-btn espace-btn-ghost" onClick={handleLogout}>
              <i className="bi bi-box-arrow-right" />
              Déconnexion
            </button>
          </div>
        </div>

        <div className="espace-layout">
          {/* Carte profil */}
          <aside className="espace-profile">
            <div className="espace-profile-top">
              <button type="button" className="espace-avatar-edit" onClick={() => setShowEdit(true)} title="Modifier mon profil">
                <Avatar name={name} email={user.email ?? ''} photo={profile?.photoURL} />
                <span className="espace-avatar-cam" aria-hidden="true">
                  <i className="bi bi-pencil-fill" />
                </span>
              </button>
              <div>
                <div className="espace-profile-name">{name || 'Sans nom'}</div>
                <RoleBadge admin={isAdmin} />
              </div>
            </div>

            <dl className="espace-profile-info">
              <dt>E-mail</dt>
              <dd>
                {user.email}
                <i className="bi bi-patch-check-fill espace-verified" title="Compte vérifié" />
              </dd>
              <dt>Téléphone</dt>
              <dd>{profile?.phone || <span className="espace-muted">Non renseigné</span>}</dd>
              <dt>Adresse de livraison</dt>
              <dd>
                {profile?.address && <div>{profile.address}</div>}
                {profile?.city && <div>{profile.city}, Maroc</div>}
                {!profile?.address && !profile?.city && <span className="espace-muted">Non renseignée</span>}
              </dd>
              {profile?.createdAt && (
                <>
                  <dt>Membre depuis</dt>
                  <dd>{formatDate(profile.createdAt)}</dd>
                </>
              )}
            </dl>

            <button type="button" className="espace-btn espace-btn-outline w-100" onClick={() => setShowEdit(true)} disabled={!profile}>
              Modifier mon profil
            </button>
          </aside>

          {/* Contenu selon le rôle */}
          <main>
            {isAdmin && (
              <div className="espace-stats">
                {[
                  { tone: 'amber', icon: 'bi-cash-stack', value: s ? formatPrice(s.revenueMonth) : '…', label: 'Chiffre d’affaires du mois', to: '/admin/statistiques' },
                  { tone: 'orange', icon: 'bi-hourglass-split', value: s?.pendingOrders ?? '…', label: 'Commandes en attente', to: '/admin/commandes' },
                  { tone: 'blue', icon: 'bi-chat-square-text', value: s?.newQuotes ?? '…', label: 'Nouveaux devis', to: '/admin/devis' },
                  { tone: 'slate', icon: 'bi-people', value: s?.usersCount ?? '…', label: 'Utilisateurs inscrits', to: '/admin/utilisateurs' },
                ].map((st) => (
                  <Link key={st.label} to={st.to} className={`espace-stat tone-${st.tone}`}>
                    <div className="espace-stat-icon">
                      <i className={`bi ${st.icon}`} />
                    </div>
                    <div className="espace-stat-value">{st.value}</div>
                    <div className="espace-stat-label">{st.label}</div>
                  </Link>
                ))}
              </div>
            )}

            <h2 className="espace-section-title">Mon compte</h2>
            <div className="espace-shortcuts">
              {accountShortcuts.map((sc) => (
                <ShortcutCard key={sc.title} item={sc} />
              ))}
            </div>

            {isAdmin ? (
              <>
                <ShortcutGroup cat="finance" items={adminGroups.finance} />
                <ShortcutGroup cat="catalog" items={adminGroups.catalog} />
                <ShortcutGroup cat="admin" items={adminGroups.admin} />
              </>
            ) : (
              <>
                <ShortcutGroup cat="shop" items={clientGroups.shop} />
                <ShortcutGroup cat="print" items={clientGroups.print} />
              </>
            )}
          </main>
        </div>
      </div>

      {profile && <ProfileModal key={profile.updatedAt} show={showEdit} onClose={() => setShowEdit(false)} profile={profile} />}
    </div>
  );
}
