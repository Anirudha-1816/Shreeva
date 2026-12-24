self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { body: event.data.text() };
    }
  }

  const title = payload.title || 'Your daily logs are waiting! 🔔';
  const options = {
    body: payload.body || 'Your logs are waiting for you. Take a moment to update your daily activities in Shreeva!',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    data: { url: payload.url || '/app/dashboard' },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const requestedUrl = new URL(event.notification.data?.url || '/app/dashboard', self.location.origin);
  const targetUrl = requestedUrl.origin === self.location.origin
    ? requestedUrl
    : new URL('/app/dashboard', self.location.origin);

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windows) => {
      const existingWindow = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (existingWindow) {
        await existingWindow.navigate(targetUrl.href);
        return existingWindow.focus();
      }
      return self.clients.openWindow(targetUrl.href);
    })
  );
});
