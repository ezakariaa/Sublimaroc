import { Badge } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import type { Product } from '../lib/types';
import { formatPrice } from '../lib/format';
import { startingPrice } from '../lib/pricing';
import ProductImage from './ProductImage';
import WishlistButton from './WishlistButton';

export default function ProductCard({ product }: { product: Product }) {
  const from = startingPrice(product);
  const hasTiers = product.quantityTiers.length > 0 || product.minQty > 1;
  const discount =
    product.compareAtPrice && product.compareAtPrice > product.basePrice
      ? Math.round((1 - product.basePrice / product.compareAtPrice) * 100)
      : 0;

  return (
    <Link to={`/produit/${product.slug}`} className="product-card d-flex flex-column text-decoration-none">
      <div className="position-relative">
        <ProductImage src={product.images[0]} name={product.name} categoryId={product.categoryId} showName={false} />
        <WishlistButton productId={product.id} />
        <div className="position-absolute top-0 start-0 p-2 pe-5 d-flex gap-1 flex-wrap">
          {discount > 0 && <Badge bg="danger">-{discount}%</Badge>}
          {(product.personalization.text || product.personalization.image) && (
            <Badge bg="light" text="dark">
              <i className="bi bi-brush me-1" />
              Personnalisable
            </Badge>
          )}
        </div>
      </div>
      <div className="p-3 d-flex flex-column flex-grow-1">
        <div className="product-title mb-1">{product.name}</div>
        {product.shortDescription && <div className="small text-muted mb-2">{product.shortDescription}</div>}
        <div className="mt-auto d-flex align-items-baseline gap-2">
          {hasTiers && <span className="small text-muted">dès</span>}
          <span className="price fs-5">{formatPrice(from)}</span>
          {product.compareAtPrice && product.compareAtPrice > product.basePrice && (
            <span className="small text-muted text-decoration-line-through">{formatPrice(product.compareAtPrice)}</span>
          )}
        </div>
      </div>
    </Link>
  );
}
