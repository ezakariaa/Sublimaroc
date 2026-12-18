import { Navigate } from 'react-router-dom';

/** La commande se fait maintenant dans la colonne de droite du panier */
export default function CheckoutPage() {
  return <Navigate to="/panier" replace />;
}
