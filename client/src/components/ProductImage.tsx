import { fileUrl } from '../lib/api';
import { gradientFor, iconFor } from '../lib/visuals';

interface Props {
  src?: string;
  name: string;
  categoryId: string;
  className?: string;
  showName?: boolean;
}

export default function ProductImage({ src, name, categoryId, className = '', showName = true }: Props) {
  if (src) return <img src={fileUrl(src)} alt={name} className={`product-img ${className}`} loading="lazy" />;
  return (
    <div className={`product-placeholder ${className}`} style={{ background: gradientFor(name) }} aria-label={name}>
      <i className={`bi bi-${iconFor(categoryId)}`} />
      {showName && <small className="mt-2">{name}</small>}
    </div>
  );
}
