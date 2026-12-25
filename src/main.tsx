import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { Slide, ToastContainer, type IconProps } from 'react-toastify';
import { AlertCircle, AlertTriangle, Check, Info, X } from 'lucide-react';
import 'react-toastify/dist/ReactToastify.css';
import './index.css';
import App from './App.tsx';

const googleClientId =
  (import.meta.env.VITE_GOOGLE_CLIENT_ID as string) ||
  '928800899912-81ire3k9j09sibcegq1hriqgg231ahqr.apps.googleusercontent.com';

const renderBrandToastIcon = ({ type }: IconProps) => {
  switch (type) {
    case 'success':
      return (
        <span className="theboys-toast-badge theboys-toast-badge--success">
          <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
        </span>
      );
    case 'error':
      return (
        <span className="theboys-toast-badge theboys-toast-badge--error">
          <AlertCircle className="h-3.5 w-3.5" strokeWidth={2.2} />
        </span>
      );
    case 'warning':
      return (
        <span className="theboys-toast-badge theboys-toast-badge--warning">
          <AlertTriangle className="h-3.5 w-3.5" strokeWidth={2.2} />
        </span>
      );
    default:
      return (
        <span className="theboys-toast-badge theboys-toast-badge--info">
          <Info className="h-3.5 w-3.5" strokeWidth={2.2} />
        </span>
      );
  }
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GoogleOAuthProvider clientId={googleClientId}>
      <App />
      <ToastContainer
        theme="light"
        position="top-right"
        transition={Slide}
        autoClose={3400}
        icon={renderBrandToastIcon}
        closeButton={({ closeToast }) => (
          <button
            type="button"
            onClick={closeToast}
            aria-label="Đóng thông báo"
            className="theboys-toast-close"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2} />
          </button>
        )}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        pauseOnFocusLoss={false}
        pauseOnHover
        draggable={false}
        limit={3}
        toastClassName="g2c-toast"
        progressClassName="g2c-toast-progress"
      />
    </GoogleOAuthProvider>
  </StrictMode>,
);
