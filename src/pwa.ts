/** Registers the offline service worker in the installable PWA build (not in the single-file preview). */
export function registerServiceWorker() {
  if (import.meta.env.MODE === 'preview-single' || import.meta.env.DEV) return;
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch((err) => console.warn('Service worker registration failed', err));
  });
}
