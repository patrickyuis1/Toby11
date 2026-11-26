import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { store } from './data/store';
import { registerServiceWorker } from './pwa';

store.init().catch((err) => {
  console.error('Could not open storage', err);
});
registerServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
