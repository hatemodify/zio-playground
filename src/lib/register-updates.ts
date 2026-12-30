const menus = new Set(['/', '/numbers', '/hangul', '/english', '/games', '/shapes']);

/** Refresh idle menus, never an in-progress lesson, drawing, game or settings form. */
export function registerUpdates() {
  if (!('serviceWorker' in navigator)) return;
  const workers = navigator.serviceWorker;
  const wasControlled = !!workers.controller;
  let pending = false;

  function refreshMenu() {
    if (!pending || document.hidden || !menus.has(location.pathname)) return;
    if (document.querySelector('[role="dialog"], input:focus, textarea:focus')) return;
    pending = false;
    location.reload();
  }

  function cacheMedia() {
    if (navigator.onLine) workers.controller?.postMessage('CACHE_LESSON_MEDIA');
  }

  workers.addEventListener('controllerchange', () => {
    pending = wasControlled;
    cacheMedia();
    refreshMenu();
  });
  window.addEventListener('online', cacheMedia);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    refreshMenu();
    void workers
      .getRegistration()
      .then((registration) => registration?.update())
      .catch(() => {});
  });
  void workers
    .register('/sw.js', { scope: '/', updateViaCache: 'none' })
    .then(() => workers.ready)
    .then(cacheMedia)
    .catch(() => {
      /* The online app also works without service workers. */
    });
}
