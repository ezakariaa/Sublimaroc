import { Link, Outlet } from 'react-router-dom';

/** Pages d'administration : même habillage que l'Espace (retour vers l'Espace Administrateur) */
export default function AdminLayout() {
  return (
    <div className="espace espace-admin">
      <div className="espace-container">
        <Link to="/espace" className="espace-back">
          <i className="bi bi-arrow-left" /> Espace Administrateur
        </Link>
        <Outlet />
      </div>
    </div>
  );
}
