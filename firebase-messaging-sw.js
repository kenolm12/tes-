/* Service worker FCM untuk notifikasi ketika halaman Savastalk ditutup. */
importScripts('https://www.gstatic.com/firebasejs/10.12.5/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.5/firebase-messaging-compat.js');
firebase.initializeApp({
 apiKey: "AIzaSyCO9N9W7D1gR4IOf8wxSL0QxGQx5arAogM",
 authDomain: "savastalk.firebaseapp.com",
 projectId: "savastalk",
 storageBucket: "savastalk.firebasestorage.app",
 messagingSenderId: "300815893563",
 appId: "1:300815893563:web:2907201098e998a603081e"
});
const messaging=firebase.messaging();
messaging.onBackgroundMessage(payload=>{
 const title=payload.notification?.title || 'Savastalk';
 const options={body:payload.notification?.body || 'Aspirasi kamu mendapat tanggapan dari OSIS.',icon:'./icon-192.png',badge:'./icon-192.png',data:{url:self.location.origin+self.location.pathname+'#lacak'}};
 self.registration.showNotification(title,options);
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const target=event.notification.data?.url || './#lacak';
 event.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
  for(const client of list){if('focus' in client){client.navigate(target);return client.focus();}}
  return clients.openWindow(target);
 }));
});
