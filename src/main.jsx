import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { i18nReady } from './i18n';
import './fonts.css';
import './index.css';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './components/ui/Toast';
import { FavoritesProvider } from './context/FavoritesContext';
import { CartProvider } from './context/CartContext';
import App from './App';

const root = createRoot(document.getElementById('root'));

// Russian and English are separate files: the first drawing waits for the visitor's language.
i18nReady.then(() => root.render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
      <AuthProvider>
        <MotionConfig reducedMotion="user">
          <ToastProvider>
            <FavoritesProvider>
              <CartProvider>
                <App />
              </CartProvider>
            </FavoritesProvider>
          </ToastProvider>
        </MotionConfig>
      </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>
));
