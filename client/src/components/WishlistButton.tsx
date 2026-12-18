import { useState, type MouseEvent } from 'react';
import { useWishlist } from '../context/WishlistContext';

/** Cœur « Ajouter aux favoris » : sur les cartes produit et la fiche produit */
export default function WishlistButton({
  productId,
  variant = 'card',
}: {
  productId: string;
  variant?: 'card' | 'page';
}) {
  const { has, toggle } = useWishlist();
  const active = has(productId);
  const [pop, setPop] = useState(false);

  const onClick = (e: MouseEvent) => {
    // La carte produit est un lien : le clic sur le cœur ne doit pas l'ouvrir
    e.preventDefault();
    e.stopPropagation();
    if (toggle(productId)) {
      setPop(true);
      window.setTimeout(() => setPop(false), 450);
    }
  };

  const label = active ? 'Retirer des favoris' : 'Ajouter aux favoris';
  return (
    <button
      type="button"
      className={`wish-btn wish-${variant}${active ? ' is-active' : ''}${pop ? ' is-pop' : ''}`}
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
    >
      <i className={`bi ${active ? 'bi-heart-fill' : 'bi-heart'}`} aria-hidden />
      {variant === 'page' && <span>{active ? 'Dans vos favoris' : 'Ajouter aux favoris'}</span>}
    </button>
  );
}
