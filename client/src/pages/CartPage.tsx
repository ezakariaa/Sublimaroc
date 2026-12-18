import { useEffect, useRef } from "react";
import { Col, Container, Row } from "react-bootstrap";
import { Link } from "react-router-dom";
import CheckoutPanel from "../components/CheckoutPanel";
import LinkButton from "../components/LinkButton";
import PageHeader from "../components/PageHeader";
import ProductImage from "../components/ProductImage";
import { useCart, type CartItem } from "../context/CartContext";
import { fileUrl, openStoredFile } from "../lib/api";
import { formatPrice } from "../lib/format";
import { useFetch } from "../lib/hooks";
import type { Product } from "../lib/types";

/** Prochain palier de prix dégressif pour un article, s'il y en a un */
function nextTier(item: CartItem) {
  return [...(item.tiers ?? [])]
    .sort((a, b) => a.min - b.min)
    .find((t) => t.min > item.qty && t.price < item.basePrice);
}

export default function CartPage() {
  const cart = useCart();
  // commande envoyée : le panier vidé ne doit pas s'afficher avant la page de confirmation
  const placed = useRef(false);

  // Prix, paliers et options toujours à jour avec le catalogue
  const products = useFetch<Product[]>("/products");
  const { sync } = cart;
  useEffect(() => {
    if (products.data) sync(products.data);
  }, [products.data, sync]);

  const productOf = (id: string) => products.data?.find((p) => p.id === id);

  if (cart.items.length === 0 && !placed.current) {
    return (
      <>
        <PageHeader title="Mon panier" crumbs={[{ label: "Panier" }]} />
        <Container className="text-center py-5">
          <i className="bi bi-bag-x display-3 text-muted" />
          <h3 className="mt-3">Votre panier est vide</h3>
          <p className="text-muted">Découvrez nos produits personnalisables.</p>
          <LinkButton to="/boutique" size="lg">
            Aller à la boutique
          </LinkButton>
        </Container>
      </>
    );
  }

  const count = cart.items.reduce((n, i) => n + i.qty, 0);

  return (
    <>
      <PageHeader title="Panier & commande" crumbs={[{ label: "Panier" }]} />
      <Container>
        <Row className="g-4">
          <Col lg={7} className="co-cart-col">
            <div className="co-cart">
              <div className="co-cart-head">
                <h2>
                  Votre panier <span>{count} article{count > 1 ? "s" : ""}</span>
                </h2>
                <strong>{formatPrice(cart.subtotal)}</strong>
              </div>

              <div className="co-items">
                {cart.items.map((item) => {
                  const unit = cart.unitPriceOf(item);
                  const tier = nextTier(item);
                  const product = productOf(item.productId);
                  const reduced = unit < item.basePrice + item.optionsDelta;
                  // photo de la valeur choisie (ex. mug à anse rouge), sinon photo du produit
                  const valueImage = product?.options
                    .map((o) => o.values.find((x) => x.label === item.options[o.name])?.images?.[0])
                    .find(Boolean);
                  return (
                    <article key={item.key} className="co-item">
                      <Link to={`/produit/${item.slug}`} className="co-item-img">
                        <ProductImage src={valueImage ?? item.image} name={item.name} categoryId={item.categoryId ?? ""} showName={false} />
                      </Link>

                      <div className="co-item-main">
                        <div className="co-item-top">
                          <Link to={`/produit/${item.slug}`} className="co-item-name">
                            {item.name}
                          </Link>
                          <button type="button" className="co-item-remove" onClick={() => cart.remove(item.key)} aria-label={`Retirer ${item.name}`} title="Retirer">
                            <i className="bi bi-trash3" />
                          </button>
                        </div>

                        {(Object.keys(item.options).length > 0 || item.customText || item.customImageUrl) && (
                          <ul className="co-opts">
                            {Object.entries(item.options).map(([k, v]) => {
                              const value = product?.options.find((o) => o.name === k)?.values.find((x) => x.label === v);
                              return (
                                <li key={k}>
                                  {value?.hex && <span className="co-swatch" style={{ background: value.hex }} />}
                                  <span className="co-opt-name">{k}</span>
                                  <strong>{v}</strong>
                                  {!!value?.priceDelta && <em>+{formatPrice(value.priceDelta)}</em>}
                                </li>
                              );
                            })}
                            {item.customText && (
                              <li className="is-wide">
                                <i className="bi bi-fonts" />
                                <span className="co-opt-name">Texte</span>
                                <strong>« {item.customText} »</strong>
                              </li>
                            )}
                            {item.customImageUrl && (
                              <li>
                                <i className="bi bi-image" />
                                <a
                                  href={fileUrl(item.customImageUrl)}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    void openStoredFile(item.customImageUrl!);
                                  }}
                                >
                                  Fichier joint
                                </a>
                              </li>
                            )}
                          </ul>
                        )}

                        <div className="co-item-bottom">
                          <div className="co-qty" role="group" aria-label={`Quantité de ${item.name}`}>
                            <button type="button" onClick={() => cart.setQty(item.key, item.qty - 1)} disabled={item.qty <= item.minQty} aria-label="Diminuer">
                              <i className="bi bi-dash" />
                            </button>
                            <input
                              type="number"
                              min={item.minQty}
                              value={item.qty}
                              aria-label="Quantité"
                              onChange={(e) => cart.setQty(item.key, Number(e.target.value) || item.minQty)}
                            />
                            <button type="button" onClick={() => cart.setQty(item.key, item.qty + 1)} aria-label="Augmenter">
                              <i className="bi bi-plus" />
                            </button>
                          </div>
                          <div className="co-item-price">
                            <small>
                              {reduced && <del>{formatPrice(item.basePrice + item.optionsDelta)}</del>} {formatPrice(unit)} / u.
                            </small>
                            <strong>{formatPrice(unit * item.qty)}</strong>
                          </div>
                        </div>

                        {tier ? (
                          <button type="button" className="co-tier" onClick={() => cart.setQty(item.key, tier.min)}>
                            <i className="bi bi-graph-down-arrow" />
                            Dès {tier.min} pièces : <strong>{formatPrice(tier.price + item.optionsDelta)} / u.</strong>
                            <span>Passer à {tier.min}</span>
                          </button>
                        ) : (
                          reduced && (
                            <div className="co-tier is-done">
                              <i className="bi bi-check2-circle" /> Prix dégressif appliqué
                            </div>
                          )
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              <Link to="/boutique" className="co-continue">
                <i className="bi bi-arrow-left" /> Continuer mes achats
              </Link>
            </div>
          </Col>
          <Col lg={5}>
            <CheckoutPanel onPlaced={() => (placed.current = true)} />
          </Col>
        </Row>
      </Container>
    </>
  );
}
