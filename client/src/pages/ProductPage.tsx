import { usePageMeta } from '../lib/pageMeta';
import { trackView } from '../lib/track';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Col, Container, Row, Spinner, Toast, ToastContainer } from 'react-bootstrap';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Loading from '../components/Loading';
import ProductImage from '../components/ProductImage';
import WishlistButton from '../components/WishlistButton';
import ProductCard from '../components/ProductCard';
import FileDropzone from '../components/FileDropzone';
import { useCategories, useFetch } from '../lib/hooks';
import { api, fileUrl } from '../lib/api';
import { formatPrice, whatsappLink } from '../lib/format';
import { round2, tierBasePrice, unitPrice } from '../lib/pricing';
import { productKind, type Product, type OptionValue } from '../lib/types';
import { useCart } from '../context/CartContext';
import { useMeta } from '../context/MetaContext';

export default function ProductPage() {
  const { slug } = useParams();
  const { data: product, loading, error } = useFetch<Product>(`/products/${slug}`);
  if (loading) return <Loading />;
  if (error || !product)
    return (
      <Container className="py-5 text-center">
        <h2>Produit introuvable</h2>
        <Link to="/boutique">Retour à la boutique</Link>
      </Container>
    );
  return <ProductDetail key={product.id} product={product} />;
}

const TEXT_MAX = 200;

function ProductDetail({ product }: { product: Product }) {
  const cart = useCart();
  const meta = useMeta();
  const navigate = useNavigate();
  const categories = useCategories();
  const category = categories.find((c) => c.id === product.categoryId);
  const related = useFetch<Product[]>(category ? `/products?category=${category.slug}&limit=5` : null);

  const minQty = product.minQty || 1;
  const [activeImg, setActiveImg] = useState(0);
  /** photos de la dernière valeur choisie qui en a (ex. Anse : Rouge) */
  const [variant, setVariant] = useState<{ option: string; label: string; images: string[] } | null>(null);
  const gallery = useMemo(
    () => (variant ? [...variant.images, ...product.images.filter((img) => !variant.images.includes(img))] : product.images),
    [variant, product.images],
  );
  const pickValue = (option: string, value: OptionValue) => {
    setSelected((s) => ({ ...s, [option]: value.label }));
    if (value.images?.length) {
      setVariant({ option, label: value.label, images: value.images });
      setActiveImg(0);
    } else if (variant?.option === option) {
      // Valeur sans photo dans la même option : on revient aux photos du produit
      setVariant(null);
      setActiveImg(0);
    }
  };
  const [selected, setSelected] = useState<Record<string, string>>(() =>
    Object.fromEntries(product.options.map((o) => [o.name, o.values[0]?.label ?? ''])),
  );
  const [qty, setQty] = useState(minQty);
  const [customText, setCustomText] = useState('');
  const [customImage, setCustomImage] = useState<{ url: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [toast, setToast] = useState(false);

  usePageMeta(product.name, product.shortDescription || product.description);
  useEffect(() => {
    trackView(location.pathname, product.id);
  }, [product.id]);

  const price = useMemo(() => unitPrice(product, qty, selected), [product, qty, selected]);
  const total = round2(price * qty);
  const tiers = [...product.quantityTiers].sort((a, b) => a.min - b.min);
  // paliers affichés : le prix de base (dès la quantité minimale), puis chaque palier
  const ladder = [{ min: minQty, price: product.basePrice }, ...tiers.filter((t) => t.min > minQty)];
  const currentBase = tierBasePrice(product.basePrice, product.quantityTiers, qty);
  const saving = round2((product.basePrice - currentBase) * qty);
  const bestPrice = Math.min(product.basePrice, ...tiers.map((t) => t.price));
  const discount =
    product.compareAtPrice && product.compareAtPrice > product.basePrice ? Math.round((1 - product.basePrice / product.compareAtPrice) * 100) : 0;
  const isPrint = productKind(product) === 'print';
  const hasCustom = product.personalization.text || product.personalization.image;
  let step = 0;

  const onUpload = async (files: File[]) => {
    setUploadError(null);
    setUploading(true);
    try {
      setCustomImage(await api.upload(files[0], 'customizations'));
    } catch (e) {
      setUploadError((e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const addToCart = (goToCart = false) => {
    cart.add({
      product,
      qty,
      options: selected,
      customText: customText.trim() || undefined,
      customImageUrl: customImage?.url,
    });
    if (goToCart) navigate('/panier');
    else setToast(true);
  };

  const waText = [
    `Bonjour SubliMaroc, je souhaite commander :`,
    `• ${product.name} × ${qty}`,
    ...Object.entries(selected).map(([k, v]) => `• ${k} : ${v}`),
    customText ? `• Texte : ${customText}` : '',
    `Total estimé : ${formatPrice(total)}`,
  ]
    .filter(Boolean)
    .join('\n');

  const setQtySafe = (n: number) => setQty(Math.max(minQty, Math.floor(n) || minQty));

  return (
    <div className="pp">
      <Container className="py-4">
        {/* Fil d'Ariane */}
        <nav className="pp-crumbs" aria-label="Fil d'Ariane">
          <Link to="/">Accueil</Link>
          <i className="bi bi-chevron-right" />
          <Link to="/boutique">Boutique</Link>
          {category && (
            <>
              <i className="bi bi-chevron-right" />
              <Link to={`/boutique/${category.slug}`}>{category.name}</Link>
            </>
          )}
          <i className="bi bi-chevron-right" />
          <span aria-current="page">{product.name}</span>
        </nav>

        <Row className="g-4 g-xl-5">
          {/* ---------- Galerie ---------- */}
          <Col lg={6}>
            <div className="pp-gallery">
              <div className="pp-main-img">
                <ProductImage key={gallery[activeImg]} src={gallery[activeImg]} name={product.name} categoryId={product.categoryId} showName={false} />
                {variant && variant.images.includes(gallery[activeImg]) && (
                  <span className="pp-variant-tag">
                    <i className="bi bi-eye" /> {variant.option} : {variant.label}
                  </span>
                )}
                <div className="pp-flags">
                  {discount > 0 && <span className="pp-flag is-promo">-{discount}%</span>}
                  {product.featured && (
                    <span className="pp-flag is-top">
                      <i className="bi bi-star-fill" /> Top vente
                    </span>
                  )}
                  {hasCustom && (
                    <span className="pp-flag">
                      <i className="bi bi-pencil" /> Personnalisable
                    </span>
                  )}
                </div>
              </div>
              {gallery.length > 1 && (
                <div className="pp-thumbs">
                  {gallery.map((img, i) => (
                    <button
                      key={img}
                      type="button"
                      className={`pp-thumb ${i === activeImg ? 'active' : ''}`}
                      onClick={() => setActiveImg(i)}
                      aria-label={`Photo ${i + 1}`}
                    >
                      <img src={fileUrl(img)} alt="" />
                    </button>
                  ))}
                </div>
              )}

              <ul className="pp-trust">
                <li>
                  <i className="bi bi-truck" />
                  <span>
                    <strong>Livraison 24–72 h</strong>
                    <small>Offerte dès {formatPrice(meta.freeShippingThreshold)}</small>
                  </span>
                </li>
                <li>
                  <i className="bi bi-cash-coin" />
                  <span>
                    <strong>Paiement à la livraison</strong>
                    <small>Ou par virement</small>
                  </span>
                </li>
                <li>
                  <i className="bi bi-telephone" />
                  <span>
                    <strong>Confirmation par appel</strong>
                    <small>Avant toute production</small>
                  </span>
                </li>
                <li>
                  <i className="bi bi-award" />
                  <span>
                    <strong>Qualité atelier</strong>
                    <small>Encres et matières pro</small>
                  </span>
                </li>
              </ul>
            </div>
          </Col>

          {/* ---------- Configuration ---------- */}
          <Col lg={6}>
            <div className="pp-buy">
              {category && (
                <Link to={`/boutique/${category.slug}`} className="pp-eyebrow">
                  {category.name}
                </Link>
              )}
              <h1 className="pp-title">{product.name}</h1>
              {product.shortDescription && <p className="pp-lead">{product.shortDescription}</p>}

              <div className="pp-price-row">
                <span className="pp-price">{formatPrice(price)}</span>
                <span className="pp-unit">/ unité</span>
                {discount > 0 && (
                  <>
                    <s className="pp-compare">{formatPrice(product.compareAtPrice!)}</s>
                    <span className="pp-discount">-{discount}%</span>
                  </>
                )}
              </div>
              {bestPrice < product.basePrice && (
                <p className="pp-from">
                  <i className="bi bi-graph-down-arrow" /> Jusqu'à <strong>{formatPrice(bestPrice)}</strong> / unité selon la quantité
                </p>
              )}

              <div className="pp-chips">
                {product.productionDays && (
                  <span className="pp-chip">
                    <i className="bi bi-clock" /> {isPrint ? 'Production' : 'Préparation'} : {product.productionDays}
                  </span>
                )}
                {minQty > 1 && (
                  <span className="pp-chip">
                    <i className="bi bi-stack" /> Dès {minQty} pièces
                  </span>
                )}
                <span className="pp-chip">
                  <i className="bi bi-cash-coin" /> Paiement à la livraison
                </span>
              </div>

              {/* Options */}
              {product.options.length > 0 && (
                <section className="pp-step">
                  <h2 className="pp-step-title">
                    <span>{++step}</span> Choisissez vos options
                  </h2>
                  {product.options.map((opt) => (
                    <div key={opt.name} className="pp-option">
                      <div className="pp-option-label">
                        {opt.name}
                        <span>{selected[opt.name]}</span>
                      </div>
                      <div className="pp-option-values">
                        {opt.values.map((v) => {
                          const on = selected[opt.name] === v.label;
                          const pick = () => pickValue(opt.name, v);
                          return opt.type === 'color' ? (
                            <button
                              key={v.label}
                              type="button"
                              className={`pp-swatch ${on ? 'selected' : ''}`}
                              style={{ background: v.hex ?? '#ccc' }}
                              title={`${v.label}${v.priceDelta ? ` (+${formatPrice(v.priceDelta)})` : ''}`}
                              aria-label={v.label}
                              aria-pressed={on}
                              onClick={pick}
                            >
                              <i className="bi bi-check-lg" />
                            </button>
                          ) : (
                            <button key={v.label} type="button" className={`pp-choice ${on ? 'selected' : ''}`} aria-pressed={on} onClick={pick}>
                              {v.images?.length ? (
                                <img className="pp-choice-thumb" src={fileUrl(v.images[0])} alt="" />
                              ) : (
                                v.icon && <i className={`bi bi-${v.icon}`} aria-hidden="true" />
                              )}
                              {v.label}
                              {v.priceDelta ? <small>+{formatPrice(v.priceDelta)}</small> : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </section>
              )}

              {/* Personnalisation */}
              {hasCustom && (
                <section className="pp-step">
                  <h2 className="pp-step-title">
                    <span>{++step}</span> Personnalisez
                  </h2>
                  {product.personalization.text && (
                    <div className="pp-field">
                      <label htmlFor="pp-text">
                        {product.personalization.textLabel || 'Texte à imprimer'}
                        <small>
                          {customText.length}/{TEXT_MAX}
                        </small>
                      </label>
                      <input
                        id="pp-text"
                        className="pp-input"
                        value={customText}
                        maxLength={TEXT_MAX}
                        placeholder="Ex : Joyeux anniversaire Yasmine !"
                        onChange={(e) => setCustomText(e.target.value)}
                      />
                    </div>
                  )}
                  {product.personalization.image && (
                    <div className="pp-field">
                      <label>Votre photo ou logo</label>
                      {customImage ? (
                        <div className="pp-file">
                          {/\.(png|jpe?g|webp|gif|svg)/i.test(customImage.name) ? (
                            <img src={fileUrl(customImage.url)} alt="" />
                          ) : (
                            <span className="pp-file-icon">
                              <i className="bi bi-file-earmark-check" />
                            </span>
                          )}
                          <span className="pp-file-name">
                            <strong>{customImage.name}</strong>
                            <small>
                              <i className="bi bi-check-circle-fill" /> Fichier bien reçu
                            </small>
                          </span>
                          <button type="button" className="pp-file-remove" onClick={() => setCustomImage(null)} aria-label="Retirer le fichier">
                            <i className="bi bi-trash3" />
                          </button>
                        </div>
                      ) : uploading ? (
                        <div className="dropzone pp-dropzone">
                          <Spinner animation="border" size="sm" /> Envoi en cours…
                        </div>
                      ) : (
                        <div className="pp-dropzone-wrap">
                          <FileDropzone
                            accept=".png,.jpg,.jpeg,.webp,.svg,.pdf,.ai,.eps"
                            label="Ajoutez votre photo ou logo"
                            hint="JPG, PNG, PDF… haute résolution conseillée"
                            onFiles={onUpload}
                          />
                        </div>
                      )}
                      {uploadError && <Alert variant="danger" className="mt-2 py-2 small mb-0">{uploadError}</Alert>}
                    </div>
                  )}
                </section>
              )}

              {/* Quantité et prix dégressifs */}
              <section className="pp-step">
                <h2 className="pp-step-title">
                  <span>{++step}</span> Quantité
                </h2>
                {ladder.length > 1 && (
                  <div className="pp-tiers" role="group" aria-label="Prix dégressifs">
                    {ladder.map((t, i) => {
                      const next = ladder[i + 1]?.min;
                      const on = qty >= t.min && (next === undefined || qty < next);
                      const off = Math.round((1 - t.price / product.basePrice) * 100);
                      return (
                        <button key={t.min} type="button" className={`pp-tier ${on ? 'active' : ''}`} onClick={() => setQtySafe(t.min)}>
                          <span className="pp-tier-qty">{t.min}+ pcs</span>
                          <strong>{formatPrice(t.price)}</strong>
                          <small>{off > 0 ? `-${off}%` : 'prix de base'}</small>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="pp-summary">
                  <div className="pp-qty" role="group" aria-label="Quantité">
                    <button type="button" onClick={() => setQtySafe(qty - 1)} disabled={qty <= minQty} aria-label="Diminuer">
                      <i className="bi bi-dash-lg" />
                    </button>
                    <input type="number" min={minQty} value={qty} onChange={(e) => setQtySafe(Number(e.target.value))} aria-label="Quantité" />
                    <button type="button" onClick={() => setQtySafe(qty + 1)} aria-label="Augmenter">
                      <i className="bi bi-plus-lg" />
                    </button>
                  </div>
                  <div className="pp-total">
                    <small>
                      {qty} × {formatPrice(price)}
                    </small>
                    <strong>{formatPrice(total)}</strong>
                    {saving > 0 && <span className="pp-saving">Vous économisez {formatPrice(saving)}</span>}
                  </div>
                </div>
              </section>

              <div className="pp-actions">
                <button type="button" className="pp-btn pp-btn-primary" onClick={() => addToCart(false)} disabled={uploading}>
                  <i className="bi bi-bag-plus" /> Ajouter au panier
                </button>
                <button type="button" className="pp-btn pp-btn-dark" onClick={() => addToCart(true)} disabled={uploading}>
                  Commander <i className="bi bi-arrow-right" />
                </button>
              </div>
              <a className="pp-whatsapp" href={whatsappLink(meta.whatsapp, waText)} target="_blank" rel="noreferrer">
                <i className="bi bi-whatsapp" /> Commander via WhatsApp
              </a>
              <div className="text-center">
                <WishlistButton productId={product.id} variant="page" />
              </div>
            </div>
          </Col>
        </Row>

        {/* ---------- Détails ---------- */}
        <Row className="g-4 mt-4">
          <Col lg={7}>
            <section className="pp-card">
              <h2>
                <i className="bi bi-card-text" /> Description
              </h2>
              <p className="pp-desc">{product.description || product.shortDescription || 'Description à venir.'}</p>
              {(product.options.length > 0 || product.productionDays || minQty > 1) && (
                <dl className="pp-specs">
                  {product.options.map((o) => (
                    <div key={o.name}>
                      <dt>{o.name}</dt>
                      <dd>{o.values.map((v) => v.label).join(', ')}</dd>
                    </div>
                  ))}
                  {product.productionDays && (
                    <div>
                      <dt>{isPrint ? 'Délai de production' : 'Délai de préparation'}</dt>
                      <dd>{product.productionDays}</dd>
                    </div>
                  )}
                  {minQty > 1 && (
                    <div>
                      <dt>Quantité minimale</dt>
                      <dd>{minQty} pièces</dd>
                    </div>
                  )}
                </dl>
              )}
            </section>
          </Col>
          <Col lg={5}>
            <section className="pp-card">
              <h2>
                <i className="bi bi-truck" /> Livraison &amp; paiement
              </h2>
              <ul className="pp-list">
                <li>
                  <i className="bi bi-geo-alt" /> Livraison dans toutes les villes du Maroc, 24 à 72 h après production.
                </li>
                <li>
                  <i className="bi bi-tag" /> Frais : {formatPrice(meta.shippingFee)}, offerts dès {formatPrice(meta.freeShippingThreshold)} d'achat.
                </li>
                <li>
                  <i className="bi bi-cash-coin" /> Paiement en espèces à la livraison ou par virement bancaire.
                </li>
                <li>
                  <i className="bi bi-telephone" /> Nous vous appelons pour valider chaque commande personnalisée avant production.
                </li>
              </ul>
            </section>
          </Col>
        </Row>

        {related.data && related.data.filter((p) => p.id !== product.id).length > 0 && (
          <section className="mt-5">
            <div className="d-flex align-items-end justify-content-between mb-3">
              <h2 className="section-title mb-0 text-start">
                <span className="eyebrow">Dans la même catégorie</span>
                Vous aimerez aussi
              </h2>
              {category && (
                <Link to={`/boutique/${category.slug}`} className="fw-semibold text-decoration-none">
                  Voir tout <i className="bi bi-arrow-right" />
                </Link>
              )}
            </div>
            <Row className="g-3 row-cols-2 row-cols-md-4">
              {related.data
                .filter((p) => p.id !== product.id)
                .slice(0, 4)
                .map((p) => (
                  <Col key={p.id}>
                    <ProductCard product={p} />
                  </Col>
                ))}
            </Row>
          </section>
        )}
      </Container>

      {/* Barre d'achat fixe sur mobile */}
      <div className="pp-mobile-bar d-lg-none">
        <div>
          <small>
            {qty} × {formatPrice(price)}
          </small>
          <strong>{formatPrice(total)}</strong>
        </div>
        <button type="button" className="pp-btn pp-btn-primary" onClick={() => addToCart(false)} disabled={uploading}>
          <i className="bi bi-bag-plus" /> Ajouter
        </button>
      </div>

      <ToastContainer position="bottom-start" className="p-3 position-fixed pp-toast">
        <Toast show={toast} onClose={() => setToast(false)} delay={3500} autohide bg="light">
          <Toast.Header>
            <i className="bi bi-check-circle-fill text-success me-2" />
            <strong className="me-auto">Ajouté au panier</strong>
          </Toast.Header>
          <Toast.Body>
            {product.name} × {qty} —{' '}
            <Link to="/panier" className="fw-semibold">
              Voir le panier
            </Link>
          </Toast.Body>
        </Toast>
      </ToastContainer>
    </div>
  );
}
