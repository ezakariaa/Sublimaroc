/** Texte d'une variante : « Anse : Rouge · Couleur : Noir » */
export const variantText = (options?: Record<string, string>) =>
  Object.entries(options ?? {})
    .map(([k, v]) => `${k} : ${v}`)
    .join(' · ');

/** Sous-catégorie et variante d'un article acheté ou en stock, en petites étiquettes */
export default function VariantChips({ options, subcategory }: { options?: Record<string, string>; subcategory?: string }) {
  const entries = Object.entries(options ?? {});
  if (!entries.length && !subcategory) return null;
  return (
    <span className="pur-vchips">
      {subcategory && (
        <span className="pur-vchip is-sub">
          <i className="bi bi-diagram-2" /> {subcategory}
        </span>
      )}
      {entries.map(([k, v]) => (
        <span key={k} className="pur-vchip">
          {k} : <strong>{v}</strong>
        </span>
      ))}
    </span>
  );
}
