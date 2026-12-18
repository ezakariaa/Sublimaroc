import { useMemo } from 'react';
import { Col, Container, Row } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import ProductCard from '../components/ProductCard';
import Loading from '../components/Loading';
import { useWishlist } from '../context/WishlistContext';
import { useFetch } from '../lib/hooks';
import type { Product } from '../lib/types';

export default function WishlistPage() {
  const { ids, clear } = useWishlist();
  const products = useFetch<Product[]>(ids.length ? '/products' : null);

  // Dans l'ordre d'ajout (le plus récent d'abord) ; un produit retiré du catalogue disparaît
  const items = useMemo(() => {
    const byId = new Map((products.data ?? []).map((p) => [p.id, p]));
    return ids.map((id) => byId.get(id)).filter((p): p is Product => Boolean(p));
  }, [ids, products.data]);

  return (
    <>
      <PageHeader title="Mes favoris" subtitle="Les produits que vous avez gardés de côté." crumbs={[{ label: 'Favoris' }]} />
      <Container className="pb-5">
        {ids.length === 0 ? (
          <div className="wish-empty">
            <span className="wish-empty-icon">
              <i className="bi bi-heart" />
            </span>
            <h2>Votre liste de favoris est vide</h2>
            <p>Cliquez sur le cœur d'un produit pour le retrouver ici plus tard.</p>
            <Link to="/boutique" className="btn btn-primary rounded-pill px-4">
              Découvrir la boutique
            </Link>
          </div>
        ) : products.loading && !products.data ? (
          <Loading />
        ) : (
          <>
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
              <p className="mb-0 text-muted">
                {items.length} produit{items.length > 1 ? 's' : ''} enregistré{items.length > 1 ? 's' : ''} sur cet appareil
              </p>
              <button type="button" className="btn btn-sm btn-outline-secondary rounded-pill" onClick={clear}>
                <i className="bi bi-trash3 me-1" /> Vider la liste
              </button>
            </div>
            <Row className="g-3 g-md-4 row-cols-2 row-cols-md-3 row-cols-lg-5">
              {items.map((p) => (
                <Col key={p.id}>
                  <ProductCard product={p} />
                </Col>
              ))}
            </Row>
          </>
        )}
      </Container>
    </>
  );
}
