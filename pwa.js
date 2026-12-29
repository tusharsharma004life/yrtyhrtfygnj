'use strict';
// Registers the service worker and the push subscription for the current skin.
// Included by every skin page, after the skin bundle, so it never blocks boot.

(async () => {
  if (!('serviceWorker' in navigator)) return;
  try { await navigator.serviceWorker.register('/sw.js', { scope: '/' }); }
  catch { return; }

  async function subscribe() {
    try {
      const reg = await navigator.serviceWorker.ready;
      const { key } = await (await fetch('/api/push/key', { credentials: 'include' })).json();
      if (!key) return;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key),
      });
      await fetch('/api/push/subscribe', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub),
      });
    } catch {}
  }

  function urlBase64ToUint8Array(base64) {
    const pad = '='.repeat((4 - (base64.length % 4)) % 4);
    const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from([...raw].map(c => c.charCodeAt(0)));
  }

  // Push needs a backend (/api/push/*) that this static host does not provide,
  // so no permission prompt is shown. Users who already granted permission
  // elsewhere are still subscribed.
  if ('Notification' in window && Notification.permission === 'granted') subscribe();

  // Live wallet updates delivered by the service worker.
  try {
    const bc = new BroadcastChannel('wallet_updates');
    bc.onmessage = e => {
      if (e.data?.type === 'wallet_received') {
        document.dispatchEvent(new CustomEvent('wallet:received', { detail: e.data }));
      }
    };
  } catch {}
})();
