import {
  Button,
  Card,
  Col,
  Container,
  Form,
  InputGroup,
  ProgressBar,
  Row,
} from "react-bootstrap";
import LinkButton from "../components/LinkButton";
import { Link } from "react-router-dom";
import PageHeader from "../components/PageHeader";
import ProductImage from "../components/ProductImage";
import { useCart } from "../context/CartContext";
import { useMeta } from "../context/MetaContext";
import { fileUrl, openStoredFile } from "../lib/api";
import { formatPrice } from "../lib/format";
import { useFetch } from "../lib/hooks";
import type { Carrier } from "../lib/types";

export default function CartPage() {
  const cart = useCart();
  const meta = useMeta();
  const remaining = meta.freeShippingThreshold - cart.subtotal;
  // Avec des transporteurs, la livraison dépend de la ville : elle est calculée à l'étape suivante
  const carriers = useFetch<Carrier[]>("/carriers");
  const byCity = (carriers.data?.length ?? 0) > 0;

  if (cart.items.length === 0) {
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

  return (
    <>
      <PageHeader title="Mon panier" crumbs={[{ label: "Panier" }]} />
      <Container>
        <Row className="g-4">
          <Col lg={8}>
            {cart.items.map((item) => {
              const unit = cart.unitPriceOf(item);
              return (
                <Card key={item.key} className="mb-3 border-0 shadow-sm">
                  <Card.Body className="d-flex gap-3 align-items-start">
                    <Link
                      to={`/produit/${item.slug}`}
                      style={{ width: 96, flexShrink: 0 }}
                      className="rounded-3 overflow-hidden"
                    >
                      <ProductImage
                        src={item.image}
                        name={item.name}
                        categoryId={item.categoryId ?? ""}
                        showName={false}
                      />
                    </Link>
                    <div className="flex-grow-1">
                      <div className="d-flex justify-content-between gap-2">
                        <Link
                          to={`/produit/${item.slug}`}
                          className="fw-semibold text-dark"
                        >
                          {item.name}
                        </Link>
                        <Button
                          variant="link"
                          className="text-danger p-0"
                          onClick={() => cart.remove(item.key)}
                          aria-label="Retirer"
                        >
                          <i className="bi bi-trash" />
                        </Button>
                      </div>
                      <div className="small text-muted">
                        {Object.entries(item.options).map(([k, v]) => (
                          <span key={k} className="me-3">
                            {k} : {v}
                          </span>
                        ))}
                        {item.customText && (
                          <div>Texte : « {item.customText} »</div>
                        )}
                        {item.customImageUrl && (
                          <div>
                            <a
                              href={fileUrl(item.customImageUrl)}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => {
                                e.preventDefault();
                                void openStoredFile(item.customImageUrl!);
                              }}
                            >
                              <i className="bi bi-image me-1" />
                              Fichier joint
                            </a>
                          </div>
                        )}
                      </div>
                      <div className="d-flex justify-content-between align-items-center mt-2 flex-wrap gap-2">
                        <InputGroup size="sm" style={{ width: 130 }}>
                          <Button
                            variant="outline-secondary"
                            onClick={() => cart.setQty(item.key, item.qty - 1)}
                          >
                            −
                          </Button>
                          <Form.Control
                            className="text-center"
                            type="number"
                            value={item.qty}
                            onChange={(e) =>
                              cart.setQty(item.key, Number(e.target.value) || 1)
                            }
                          />
                          <Button
                            variant="outline-secondary"
                            onClick={() => cart.setQty(item.key, item.qty + 1)}
                          >
                            +
                          </Button>
                        </InputGroup>
                        <div className="text-end">
                          <div className="small text-muted">
                            {formatPrice(unit)} / u.
                          </div>
                          <div className="fw-bold">
                            {formatPrice(unit * item.qty)}
                          </div>
                        </div>
                      </div>
                    </div>
                  </Card.Body>
                </Card>
              );
            })}
            <Link to="/boutique">
              <i className="bi bi-arrow-left me-1" />
              Continuer mes achats
            </Link>
          </Col>
          <Col lg={4}>
            <Card
              className="border-0 shadow-sm position-sticky"
              style={{ top: 130 }}
            >
              <Card.Body>
                <h5 className="fw-bold mb-3">Récapitulatif</h5>
                {byCity ? (
                  <div className="small text-muted mb-3">
                    <i className="bi bi-truck me-1" />
                    Livraison partout au Maroc : prix et délai selon votre ville.
                  </div>
                ) : remaining > 0 ? (
                  <div className="small mb-3">
                    Plus que <strong>{formatPrice(remaining)}</strong> pour la
                    livraison gratuite
                    <ProgressBar
                      now={(cart.subtotal / meta.freeShippingThreshold) * 100}
                      className="mt-1"
                      style={{ height: 6 }}
                    />
                  </div>
                ) : (
                  <div className="small text-success mb-3">
                    <i className="bi bi-check-circle me-1" />
                    Livraison gratuite !
                  </div>
                )}
                <div className="d-flex justify-content-between mb-2">
                  <span>Sous-total</span>
                  <span>{formatPrice(cart.subtotal)}</span>
                </div>
                <div className="d-flex justify-content-between mb-2">
                  <span>Livraison</span>
                  <span>
                    {byCity ? (
                      <small className="text-muted">À l’étape suivante</small>
                    ) : cart.shipping ? (
                      formatPrice(cart.shipping)
                    ) : (
                      "Gratuite"
                    )}
                  </span>
                </div>
                <hr />
                <div className="d-flex justify-content-between fw-bold fs-5 mb-3">
                  <span>
                    Total
                    {byCity && <small className="d-block fw-normal text-muted fs-6">hors livraison</small>}
                  </span>
                  <span>{formatPrice(byCity ? cart.subtotal : cart.total)}</span>
                </div>
                <LinkButton to="/commande" size="lg" className="w-100">
                  Passer la commande
                </LinkButton>
                <div className="small text-muted text-center mt-2">
                  <i className="bi bi-shield-check me-1" />
                  Paiement à la livraison
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    </>
  );
}
