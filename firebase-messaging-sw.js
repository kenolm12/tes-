importScripts('https://www.gstatic.com/firebasejs/10.12.5/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.5/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyCO9V9W7D1gR4IOf8wxSL0QxGQx5arAogM",
  authDomain: "savastalk.firebaseapp.com",
  projectId: "savastalk",
  storageBucket: "savastalk.firebasestorage.app",
  messagingSenderId: "300815893563",
  appId: "1:300815893563:web:2907201098e998a603081e"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const data = payload.data || {};
  const title = data.title || 'Tanggapan OSIS · Savastalk';
  const body = data.body || 'Aspirasi kamu mendapat pembaruan dari OSIS.';
  const targetUrl = data.url || (data.code ? `./#lacak?code=${encodeURIComponent(data.code)}` : './#lacak');

  return self.registration.showNotification(title, {
    body,
    icon: './assets/logo.png',
    badge: './assets/logo.png',
    tag: data.code ? `sava-${data.code}` : 'sava-notif',
    renotify: true,
    vibrate: [200, 100, 200],
    data: { url: targetUrl }
  });
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || './#lacak', self.location.origin).href;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
    })
  );
});
