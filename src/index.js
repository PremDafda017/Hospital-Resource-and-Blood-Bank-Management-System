import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import './styles/clinicalTheme.css';
import './styles/global.css';
import App from './App';
import { ClerkProvider } from '@clerk/clerk-react';
import { installLegacyApiBridge } from './utils/apiConfig';

installLegacyApiBridge();

const clerkPubKey = process.env.REACT_APP_CLERK_PUBLISHABLE_KEY || '';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <ClerkProvider
      publishableKey={clerkPubKey}
      appearance={{
        elements: {
          rootBox: 'mx-auto',
          card: 'shadow-none'
        }
      }}
      signInForceRedirectUrl="/login"
      signUpForceRedirectUrl="/register"
      signInFallbackRedirectUrl="/login"
      signUpFallbackRedirectUrl="/register"
    >
      <App />
    </ClerkProvider>
  </React.StrictMode>
);

if (typeof window !== 'undefined' && 'serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
