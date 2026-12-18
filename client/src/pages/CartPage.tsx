import { useRef } from "react";
import { Button, Card, Col, Container, Form, InputGroup, Row } from "react-bootstrap";
import CheckoutPanel from "../components/CheckoutPanel";
import LinkButton from "../components/LinkButton";
import { Link } from "react-router-dom";
import PageHeader from "../components/PageHeader";
import ProductImage from "../components/ProductImage";
import { useCart } from "../context/CartContext";
import { fileUrl, openStoredFile } from "../lib/api";
import { formatPrice } from "../lib/format";

export default function CartPage() {
  const cart = useCart();
  // commande envoyée : le panier vidé ne doit pas s'afficher avant la page de confirmation
  const placed = useRef(false);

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

  return (
    <>
      <PageHeader title="Panier &amp; commande" crumbs={[{ label: "Panier" }]} />
      <Container>
        <Row className="g-4">
          <Col lg={7} xl={7}>
            <div className="co-cart-head">
              <h2>
                Votre panier <span>{cart.items.reduce((n, i) => n + i.qty, 0)} article{cart.items.reduce((n, i) => n + i.qty, 0) > 1 ? 's' : ''}</span>
              </h2>
              <strong>{formatPrice(cart.subtotal)}</strong>
            </div>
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
          <Col lg={5} xl={5}>
            <CheckoutPanel onPlaced={() => (placed.current = true)} />
          </Col>
        </Row>
      </Container>
    </>
  );
}
