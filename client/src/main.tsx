import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fontsource/poppins/800.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import './styles/custom.scss';
import './styles/espace.css';
import './styles/megamenu.css';
import './styles/catbar.css';
import './styles/product.css';
import './styles/services.css';
import './styles/purchases.css';
import './styles/stock.css';
import './styles/orders.css';
import './styles/reviews.css';
import './styles/banners.css';
import './styles/header-extras.css';
import './styles/carriers.css';
import './styles/payments.css';
import './styles/marketing.css';
import './styles/checkout.css';
import './styles/theme.css';
import './styles/theme-dark.css';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { WishlistProvider } from './context/WishlistContext';
import { MetaProvider } from './context/MetaContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <MetaProvider>
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>
              <App />
            </WishlistProvider>
          </CartProvider>
        </AuthProvider>
      </MetaProvider>
    </BrowserRouter>
  </StrictMode>,
);
