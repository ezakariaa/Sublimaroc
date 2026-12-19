import { usePageMeta } from '../lib/pageMeta';
import { useEffect, useState } from 'react';
import { Alert, Col, Container, Form, ListGroup, Row } from 'react-bootstrap';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import PageHeader from '../components/PageHeader';
import ProductCard from '../components/ProductCard';
import Loading from '../components/Loading';
import { useCategories, useFetch, useSubcategories } from '../lib/hooks';
import type { Product } from '../lib/types';

export default function ShopPage() {
  const { categorySlug } = useParams();
  const [params, setParams] = useSearchParams();
  const categories = useCategories();
  const category = categories.find((c) => c.slug === categorySlug);
  usePageMeta(
    category ? category.name : 'Boutique',
    category?.description || 'Produits personnalisés à commander en ligne : mugs, t-shirts, coussins, cadeaux et goodies imprimés au Maroc. Livraison partout au Maroc.',
  );
  const subcategories = useSubcategories().filter((s) => s.categoryId === category?.id);

  const q = params.get('q') ?? '';
  const sort = params.get('sort') ?? 'newest';
  const max = params.get('max') ?? '';
  const sous = params.get('sous') ?? '';
  const sub = subcategories.find((s) => s.slug === sous);
  const [search, setSearch] = useState(q);
  useEffect(() => {
    setSearch(q);
  }, [q]);

  const query = new URLSearchParams();
  if (categorySlug) query.set('category', categorySlug);
  if (categorySlug && sous) query.set('sub', sous);
  if (q) query.set('q', q);
  if (max) query.set('max', max);
  query.set('sort', sort);
  const { data: products, loading, error } = useFetch<Product[]>(`/products?${query}`);

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title={sub?.name ?? category?.name ?? (q ? `Résultats pour « ${q} »` : 'Boutique')}
        subtitle={category?.description ?? 'Tous nos produits personnalisables, imprimés dans notre atelier.'}
        crumbs={
          category
            ? [
                { label: 'Boutique', to: '/boutique' },
                sub ? { label: category.name, to: `/boutique/${category.slug}` } : { label: category.name },
                ...(sub ? [{ label: sub.name }] : []),
              ]
            : [{ label: 'Boutique' }]
        }
      />
      <Container>
        <Row className="g-4">
          <Col lg={3}>
            <div className="position-sticky" style={{ top: 130 }}>
              <h6 className="fw-bold">Catégories</h6>
              <ListGroup variant="flush" className="mb-4">
                <ListGroup.Item action as={Link} to="/boutique" active={!categorySlug}>
                  Tous les produits
                </ListGroup.Item>
                {categories.map((c) => (
                  <ListGroup.Item key={c.id} action as={Link} to={`/boutique/${c.slug}`} active={c.slug === categorySlug}>
                    <i className={`bi bi-${c.icon ?? 'tag'} me-2`} />
                    {c.name}
                  </ListGroup.Item>
                ))}
              </ListGroup>
              <h6 className="fw-bold">Rechercher</h6>
              <Form
                onSubmit={(e) => {
                  e.preventDefault();
                  update('q', search.trim());
                }}
                className="mb-4"
              >
                <Form.Control placeholder="Mug, t-shirt, porte-clés…" value={search} onChange={(e) => setSearch(e.target.value)} />
              </Form>
              <h6 className="fw-bold">Budget max</h6>
              <Form.Select value={max} onChange={(e) => update('max', e.target.value)}>
                <option value="">Tous les prix</option>
                <option value="50">Moins de 50 DH</option>
                <option value="100">Moins de 100 DH</option>
                <option value="200">Moins de 200 DH</option>
                <option value="500">Moins de 500 DH</option>
              </Form.Select>
            </div>
          </Col>
          <Col lg={9}>
            <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
              <span className="text-muted small">{products ? `${products.length} produit(s)` : ''}</span>
              <Form.Select size="sm" style={{ width: 220 }} value={sort} onChange={(e) => update('sort', e.target.value)}>
                <option value="newest">Nouveautés</option>
                <option value="price_asc">Prix croissant</option>
                <option value="price_desc">Prix décroissant</option>
                <option value="name">Nom A → Z</option>
              </Form.Select>
            </div>
            {subcategories.length > 0 && (
              <div className="shop-subs" role="group" aria-label="Sous-catégories">
                <button type="button" className={`shop-sub ${!sous ? 'active' : ''}`} onClick={() => update('sous', '')}>
                  Tout « {category?.name} »
                </button>
                {subcategories.map((s) => (
                  <button key={s.id} type="button" className={`shop-sub ${s.slug === sous ? 'active' : ''}`} onClick={() => update('sous', s.slug)}>
                    {s.name}
                  </button>
                ))}
              </div>
            )}
            {error && <Alert variant="danger">{error}</Alert>}
            {loading ? (
              <Loading />
            ) : products?.length === 0 ? (
              <div className="text-center py-5 text-muted">
                <i className="bi bi-search fs-1" />
                <p className="mt-2">Aucun produit ne correspond à votre recherche.</p>
                <Link to="/devis">Besoin d’un produit sur mesure ? Demandez un devis</Link>
              </div>
            ) : (
              <Row className="g-3 g-md-4 row-cols-2 row-cols-md-3">
                {products?.map((p) => (
                  <Col key={p.id}>
                    <ProductCard product={p} />
                  </Col>
                ))}
              </Row>
            )}
          </Col>
        </Row>
      </Container>
    </>
  );
}
