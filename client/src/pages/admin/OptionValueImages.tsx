import { useRef, useState } from 'react';
import { Spinner } from 'react-bootstrap';
import { api, fileUrl } from '../../lib/api';

const MAX = 8;

interface Props {
  /** valeur concernée (ex : Rouge) */
  label: string;
  images: string[];
  /** photos déjà ajoutées au produit, réutilisables d'un clic */
  productImages: string[];
  onChange: (images: string[]) => void;
  onError: (message: string) => void;
}

/** Photos d'une valeur d'option : montrées sur la fiche produit quand le client choisit cette valeur */
export default function OptionValueImages({ label, images, productImages, onChange, onError }: Props) {
  const [uploading, setUploading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const reusable = productImages.filter((img) => !images.includes(img));

  const onFiles = async (files: FileList | null) => {
    const list = Array.from(files ?? [])
      .filter((f) => f.type.startsWith('image/'))
      .slice(0, MAX - images.length);
    if (!list.length) return;
    setUploading(true);
    try {
      const uploaded = await Promise.all(list.map((f) => api.upload(f, 'products')));
      onChange([...images, ...uploaded.map((u) => u.url)]);
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setUploading(false);
      if (input.current) input.current.value = '';
    }
  };

  return (
    <div className="pfm-vimgs">
      <div className="pfm-vimgs-head">
        <i className="bi bi-images" /> Photos de « {label || 'cette valeur'} »
        <small>Affichées en grand sur la fiche quand le client choisit cette valeur. La première est la principale.</small>
      </div>
      <div className="pfm-vimgs-list">
        {images.map((img, i) => (
          <div key={img} className={`pfm-vimg ${i === 0 ? 'is-main' : ''}`}>
            <img src={fileUrl(img)} alt="" />
            {i > 0 && (
              <button type="button" className="pfm-vimg-main" onClick={() => onChange([img, ...images.filter((x) => x !== img)])} title="Mettre en premier" aria-label="Mettre cette photo en premier">
                <i className="bi bi-star" />
              </button>
            )}
            <button type="button" className="pfm-vimg-del" onClick={() => onChange(images.filter((x) => x !== img))} title="Retirer" aria-label="Retirer cette photo">
              <i className="bi bi-x-lg" />
            </button>
          </div>
        ))}
        {images.length < MAX && (
          <button type="button" className="pfm-vimg-add" onClick={() => input.current?.click()} disabled={uploading}>
            {uploading ? <Spinner size="sm" /> : <i className="bi bi-cloud-arrow-up" />}
            <span>{uploading ? 'Envoi…' : 'Ajouter'}</span>
          </button>
        )}
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
      </div>
      {reusable.length > 0 && images.length < MAX && (
        <div className="pfm-vimgs-reuse">
          <span>Depuis les photos du produit :</span>
          {reusable.map((img) => (
            <button key={img} type="button" onClick={() => onChange([...images, img])} title="Ajouter cette photo" aria-label="Ajouter cette photo du produit">
              <img src={fileUrl(img)} alt="" />
              <i className="bi bi-plus-lg" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
