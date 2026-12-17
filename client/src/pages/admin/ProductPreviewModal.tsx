import { useState } from 'react';
import { Modal } from 'react-bootstrap';
import ProductImage from '../../components/ProductImage';
import { formatPrice } from '../../lib/format';
import { productKind, type Category, type Product } from '../../lib/types';

interface Props {
  product: Product;
  category?: Category;
  subcategory?: string;
  onClose: () => void;
  onEdit: () => void;
}

/** Aperçu rapide d'un produit, tel que le client le verra, sans quitter la liste */
export default function ProductPreviewModal({ product: p, category, subcategory, onClose, onEdit }: Props) {
  const [img, setImg] = useState(0);
  const kind = productKind(p);
  const discount = p.compareAtPrice && p.compareAtPrice > p.basePrice ? Math.round((1 - p.basePrice / p.compareAtPrice) * 100) : 0;
  const tiers = [{ min: Math.max(1, p.minQty), price: p.basePrice }, ...[...p.quantityTiers].sort((a, b) => a.min - b.min)];

  return (
    <Modal show onHide={onClose} centered scrollable size="xl" dialogClassName="optm-dialog" contentClassName="optm-content">
      <div className="optm-head">
        <span className={`optm-head-icon pv-head-icon is-${kind}`}>
          <i className="bi bi-eye" />
        </span>
        <div className="optm-head-text">
          <span className="optm-eyebrow">Aperçu · {kind === 'shop' ? 'Produit boutique' : 'Produit à imprimer'}</span>
          <h2>{p.name}</h2>
        </div>
        <button type="button" className="optm-close" onClick={onClose} aria-label="Fermer">
          <i className="bi bi-x-lg" />
        </button>
      </div>

      <Modal.Body className="optm-body pv-body">
        <div className="pv-grid">
          {/* Images */}
          <div className="pv-gallery">
            <div className="pv-main">
              <ProductImage src={p.images[img]} name={p.name} categoryId={p.categoryId} />
              <div className="pv-flags">
                {discount > 0 && <span className="pv-flag is-promo">-{discount}%</span>}
                {p.featured && (
                  <span className="pv-flag is-top">
                    <i className="bi bi-star-fill" /> Mis en avant
                  </span>
                )}
                {!p.active && (
                  <span className="pv-flag is-hidden">
                    <i className="bi bi-eye-slash" /> Masqué
                  </span>
                )}
              </div>
            </div>
            {p.images.length > 1 && (
              <div className="pv-thumbs">
                {p.images.map((src, i) => (
                  <button key={src} type="button" className={i === img ? 'active' : ''} onClick={() => setImg(i)} aria-label={`Image ${i + 1}`}>
                    <ProductImage src={src} name={p.name} categoryId={p.categoryId} showName={false} />
                  </button>
                ))}
              </div>
            )}
            {!p.images.length && (
              <p className="pv-hint">
                <i className="bi bi-image" /> Aucune photo : un visuel coloré s’affiche à la place.
              </p>
            )}
          </div>

          {/* Informations */}
          <div className="pv-info">
            <div className="pv-crumbs">
              <i className="bi bi-folder2" /> {category?.name ?? 'Sans catégorie'}
              {subcategory && (
                <>
                  <i className="bi bi-chevron-right" /> {subcategory}
                </>
              )}
            </div>
            {p.shortDescription && <p className="pv-lead">{p.shortDescription}</p>}

            <div className="pv-price">
              <strong>{formatPrice(p.basePrice)}</strong>
              <span>/ unité</span>
              {p.compareAtPrice ? <s>{formatPrice(p.compareAtPrice)}</s> : null}
            </div>

            {tiers.length > 1 && (
              <div className="pv-block">
                <h3>Prix selon la quantité</h3>
                <div className="pv-tiers">
                  {tiers.map((t) => (
                    <div key={t.min} className="pv-tier">
                      <span>
                        dès {t.min} pièce{t.min > 1 ? 's' : ''}
                      </span>
                      <strong>{formatPrice(t.price)}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {p.options.length > 0 && (
              <div className="pv-block">
                <h3>Options</h3>
                {p.options.map((o) => (
                  <div key={o.name} className="pv-option">
                    <span className="pv-option-name">{o.name}</span>
                    <div className="pv-values">
                      {o.values.map((v) =>
                        o.type === 'color' ? (
                          <span key={v.label} className="pv-swatch" title={v.label}>
                            <span style={{ background: v.hex ?? '#ccc' }} />
                            {v.label}
                            {v.priceDelta ? <em>+{formatPrice(v.priceDelta)}</em> : null}
                          </span>
                        ) : (
                          <span key={v.label} className="pv-chip">
                            {v.icon && <i className={`bi bi-${v.icon}`} />}
                            {v.label}
                            {v.priceDelta ? <em>+{formatPrice(v.priceDelta)}</em> : null}
                          </span>
                        ),
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="pv-facts">
              <span className={p.personalization.text ? 'is-on' : ''}>
                <i className="bi bi-type" /> {p.personalization.text ? p.personalization.textLabel || 'Texte du client' : 'Pas de texte'}
              </span>
              <span className={p.personalization.image ? 'is-on' : ''}>
                <i className="bi bi-image" /> {p.personalization.image ? 'Visuel ou logo du client' : 'Pas de visuel'}
              </span>
              <span>
                <i className="bi bi-stack" /> Dès {p.minQty} pièce{p.minQty > 1 ? 's' : ''}
              </span>
              {p.productionDays && (
                <span>
                  <i className="bi bi-clock" /> {p.productionDays}
                </span>
              )}
            </div>

            {p.description && (
              <div className="pv-block">
                <h3>Description</h3>
                <p className="pv-desc">{p.description}</p>
              </div>
            )}

            {p.tags.length > 0 && (
              <div className="pv-tags">
                {p.tags.map((t) => (
                  <span key={t}>#{t}</span>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal.Body>

      <div className="optm-foot">
        <a className="optm-foot-info pv-link" href={`/produit/${p.slug}`} target="_blank" rel="noreferrer">
          <i className="bi bi-box-arrow-up-right" /> /produit/{p.slug}
        </a>
        <div className="d-flex gap-2">
          <a className="espace-btn espace-btn-ghost" href={`/produit/${p.slug}`} target="_blank" rel="noreferrer">
            <i className="bi bi-shop" /> Ouvrir la fiche
          </a>
          <button type="button" className="espace-btn espace-btn-primary" onClick={onEdit}>
            <i className="bi bi-pencil" /> Modifier
          </button>
        </div>
      </div>
    </Modal>
  );
}
