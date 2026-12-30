
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, getDoc, addDoc, getDocs, query, orderBy, serverTimestamp, updateDoc, deleteDoc, onSnapshot, writeBatch, increment } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { getMessaging, getToken, isSupported, onMessage } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-messaging.js";

// Konfigurasi Firebase project Savastalk yang sudah dipakai pada versi sebelumnya.
const firebaseConfig = {
  apiKey: "AIzaSyCO9V9W7D1gR4IOf8wxSL0QxGQx5arAogM",
  authDomain: "savastalk.firebaseapp.com",
  projectId: "savastalk",
  storageBucket: "savastalk.firebasestorage.app",
  messagingSenderId: "300815893563",
  appId: "1:300815893563:web:2907201098e998a603081e"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
// GANTI dengan Web Push certificate key (VAPID public key) dari Firebase Console > Project settings > Cloud Messaging.
const VAPID_PUBLIC_KEY = "BJFEX653blMxPaCghNNW_6sECvfn8KCZHGXUttVnKLW-Ji5XWgmTlUbV87bID5Yppi_0KrF35HodxhY1nbRN3Z4";
// Tempel URL Cloudflare Worker kamu di sini (misal: "https://savastalk-push.username.workers.dev").
const PUSH_WORKER_URL = "https://savastalk-push.t89239005.workers.dev/";
const dateOf = value => value?.toDate ? value.toDate().toISOString() : (value || new Date().toISOString());
const normalizeAspirasi = d => { const isLaporan = d.topik === 'Laporan' || d.tipe === 'laporan' || d.type === 'laporan'; return {id:d.id||d.code,code:d.code||d.id,type:isLaporan?'laporan':'aspirasi',category:d.category||d.jenis||d.topik||'Lainnya',name:d.name||d.nama||'Anonim',title:d.title||d.judul||'',message:d.message||d.pesan||'',status:d.status||'Baru',response:d.response||d.tanggapan||'',papanId:d.papanId||'',date:dateOf(d.createdAt||d.date),notifyOnResponse:!!d.notifyOnResponse}; };
const normalizeMenfess = d => ({id:d.id||'',name:d.name||d.from||'Anonim',to:d.to||'Umum',message:d.message||d.msg||'',spotifyUrl:d.spotifyUrl||'',date:dateOf(d.createdAt||d.date)});
window.savaDB = {
 async addAspirasi(item){ const isLaporan=item.type==='laporan'; await setDoc(doc(db,'aspirasi',item.code), {code:item.code,jenis:item.category,topik:isLaporan?'Laporan':item.category,judul:item.title,pesan:item.message,status:'Baru',createdAt:serverTimestamp(),nama:item.name,anonim:item.anonymous,notifyOnResponse:!!item.notifyOnResponse}); },
 async setAspirasiNotify(code,enabled){ await updateDoc(doc(db,'aspirasi',code),{notifyOnResponse:!!enabled}); },
 async getAspirasiByCode(code){ const snap=await getDoc(doc(db,'aspirasi',code)); return snap.exists()?normalizeAspirasi({...snap.data(),id:snap.id}):null; },
 subscribeAspirasi(code,callback,onError){ return onSnapshot(doc(db,'aspirasi',code),snap=>callback(snap.exists()?normalizeAspirasi({...snap.data(),id:snap.id}):null),onError); },
 async addMenfess(item){ item.id=(await addDoc(collection(db,'menfess'), {from:item.name,to:item.to||'Umum',msg:item.message,spotifyUrl:item.spotifyUrl||'',createdAt:serverTimestamp()})).id; },
 async loadMenfess(){ const snap=await getDocs(query(collection(db,'menfess'),orderBy('createdAt','desc'))); window.cloudMenfessCache=snap.docs.map(x=>normalizeMenfess({...x.data(),id:x.id})); return window.cloudMenfessCache; },
 async loadAspirasi(){ const snap=await getDocs(query(collection(db,'aspirasi'),orderBy('createdAt','desc'))); return snap.docs.map(x=>normalizeAspirasi({...x.data(),id:x.id})); },
 async updateAspirasi(id,status,response){ await updateDoc(doc(db,'aspirasi',id),{status,response:response.trim(),updatedAt:serverTimestamp()}); },
 async deleteAspirasi(id){ const s=await getDoc(doc(db,'aspirasi',id)); if(s.data()?.papanId) await deleteDoc(doc(db,'papan',s.data().papanId)); await deleteDoc(doc(db,'aspirasi',id)); },
 // ID papan acak, bukan kode tiket, supaya tiket (berisi nama) tidak bisa ditelusuri.
 async togglePapan(item){ const b=writeBatch(db),ref=item.papanId?doc(db,'papan',item.papanId):doc(collection(db,'papan')); if(item.papanId) b.delete(ref); else b.set(ref,{judul:item.title,kategori:item.category,tanggapan:item.response||'',createdAt:serverTimestamp()}); const id=item.papanId?'':ref.id; b.update(doc(db,'aspirasi',item.id||item.code),{papanId:id}); await b.commit(); return id; },
 async loadPapan(){ const s=await getDocs(query(collection(db,'papan'),orderBy('createdAt','desc'))); return s.docs.map(x=>x.data()); },
 async addLaporan(menfessId){ await addDoc(collection(db,'laporan'),{menfessId,createdAt:serverTimestamp()}); },
 async loadLaporan(){ const s=await getDocs(collection(db,'laporan')); return s.docs.map(x=>x.data().menfessId); },
 async deleteMenfess(id){ await deleteDoc(doc(db,'menfess',id)); },
 async loadPublicStats(){ const s=await getDoc(doc(db,'stats','ringkasan')); if(!s.exists()) return null; const d=s.data()||{}; return {aspirasi:Number(d.aspirasi)||0,laporan:Number(d.laporan)||0}; },
 async incrementPublicStat(type){ const field=type==='laporan'?'laporan':'aspirasi'; try{ await updateDoc(doc(db,'stats','ringkasan'),{[field]:increment(1)}); }catch(err){ console.warn('Stat publik belum dapat diperbarui:',err?.code||err); } },
 async syncPublicStats(rows){ const list=Array.isArray(rows)?rows:[]; const laporanCount=list.filter(x=>x?.type==='laporan').length; const aspirasiCount=list.length-laporanCount; try{ await setDoc(doc(db,'stats','ringkasan'),{aspirasi:aspirasiCount,laporan:laporanCount,updatedAt:serverTimestamp()},{merge:true}); }catch(err){ console.warn('Sinkronisasi stat publik dilewati:',err?.code||err); } }
};
window.dispatchEvent(new Event('sava-db-ready'));
try { const posts=await window.savaDB.loadMenfess(); window.dispatchEvent(new CustomEvent('sava-menfess-loaded',{detail:posts})); } catch(err) { console.warn('Menfess Firestore belum dapat dibaca:',err); }
try { const stats=await window.savaDB.loadPublicStats(); if(stats){ window.cloudStatsCache=stats; window.dispatchEvent(new CustomEvent('sava-stats-loaded',{detail:stats})); } } catch(err) { console.warn('Statistik publik belum dapat dibaca:',err?.code||err); }
window.addEventListener('sava-menfess-loaded',e=>{ window.cloudMenfessCache=e.detail; document.dispatchEvent(new Event('sava-refresh-cloud')); });
const loginPanel = document.getElementById('osisLoginPanel');
const dashboard = document.getElementById('osisDashboard');
const loginForm = document.getElementById('osisLoginForm');
const loginMessage = document.getElementById('osisLoginMessage');
const loginButton = document.getElementById('osisLoginButton');

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  loginButton.disabled = true;
  loginMessage.textContent = 'Sedang memverifikasi akun...';
  try {
    const email = document.getElementById('osisEmail').value.trim();
    const password = document.getElementById('osisPassword').value;
    await signInWithEmailAndPassword(auth, email, password);
    loginMessage.textContent = 'Login berhasil.';
    loginForm.reset();
  } catch (error) {
    loginMessage.textContent = 'Login gagal. Periksa email dan password, lalu coba lagi.';
  } finally {
    loginButton.disabled = false;
  }
});

document.getElementById('osisLogoutBtn').addEventListener('click', async () => {
  try { await signOut(auth); }
  catch { loginMessage.textContent = 'Gagal keluar. Periksa koneksi internet lalu coba lagi.'; }
});

let stopLaporan;
onAuthStateChanged(auth, async (user) => {
  if(!user){ stopLaporan?.(); stopLaporan=null; window.dispatchEvent(new Event('sava-admin-logout')); }
  const allowedEmail = 'osismpk141@sch.id';
  const isAuthorized = !!user && (user.email || '').toLowerCase() === allowedEmail;
  loginPanel.hidden = isAuthorized;
  dashboard.hidden = !isAuthorized;
  if (isAuthorized) {
    document.getElementById('osisSignedInAs').textContent = 'Login sebagai ' + user.email;
    // Pastikan tampilan dashboard menampilkan data lokal setelah login.
    try { const rows=await window.savaDB.loadAspirasi(); window.dispatchEvent(new CustomEvent('sava-aspirasi-loaded',{detail:rows})); window.savaDB.syncPublicStats(rows); stopLaporan?.(); stopLaporan=onSnapshot(collection(db,'laporan'),s=>window.dispatchEvent(new CustomEvent('sava-laporan-loaded',{detail:s.docs.map(x=>x.data().menfessId)})),err=>{loginMessage.textContent='Laporan menfess tidak bisa dibaca: '+err.code;console.warn(err);}); } catch(err) { loginMessage.textContent='Login berhasil, tetapi data Firestore tidak dapat dibaca. Periksa Rules.'; }
  } else if (user) {
    signOut(auth);
    loginMessage.textContent = 'Akun ini tidak termasuk akun pengurus OSIS yang diizinkan.';
  }
});

// Firebase Cloud Messaging: push token diikat ke kode tiket, bukan identitas siswa.
let onMessageBound = false;
window.savaPush = {
 async registerTicket(code){
  if(!('Notification' in window) || !('serviceWorker' in navigator)) throw new Error('Browser tidak mendukung push notification.');
  if(!VAPID_PUBLIC_KEY || VAPID_PUBLIC_KEY.includes('PASTE_')) throw new Error('VAPID public key belum dipasang.');
  if(!(await isSupported())) throw new Error('Firebase Messaging tidak didukung browser ini.');
  let permission=Notification.permission;
  if(permission==='default') permission=await Notification.requestPermission();
  if(permission!=='granted') throw new Error('Izin notifikasi tidak diberikan.');
  const registration=await navigator.serviceWorker.register('./firebase-messaging-sw.js');
  const activeReg=await navigator.serviceWorker.ready.catch(()=>registration);
  const messaging=getMessaging(app);
  const token=await getToken(messaging,{vapidKey:VAPID_PUBLIC_KEY,serviceWorkerRegistration:activeReg||registration});
  if(!token) throw new Error('Token push tidak berhasil dibuat.');
  await setDoc(doc(db,'pushTokens',code),{token,code,createdAt:serverTimestamp()});
  if(!onMessageBound){
   onMessageBound=true;
   onMessage(messaging,payload=>{
    const data=payload.data||{};
    const title=payload.notification?.title || data.title || 'Savastalk';
    const body=payload.notification?.body || data.body || 'Aspirasi kamu mendapat tanggapan dari OSIS.';
    const targetCode=data.code?`?code=${encodeURIComponent(data.code)}`:'';
    (activeReg||registration).showNotification(title,{body,icon:'./assets/logo.png',badge:'./assets/logo.png',tag:data.code?`sava-${data.code}`:'sava-notif',renotify:true,vibrate:[200,100,200],data:{url:location.origin+location.pathname+'#lacak'+targetCode}});
   });
  }
  return true;
 },
 async sendTicketNotification({code,title,status,response}){
  if(!PUSH_WORKER_URL) return {skipped:true,reason:'PUSH_WORKER_URL belum diisi'};
  const user=auth.currentUser;
  if(!user) throw new Error('OSIS belum login.');
  const idToken=await user.getIdToken();
  const res=await fetch(PUSH_WORKER_URL,{
   method:'POST',
   headers:{'Content-Type':'application/json','Authorization':'Bearer '+idToken},
   body:JSON.stringify({code,title,status,response})
  });
  if(!res.ok){
   const text=await res.text().catch(()=>'');
   throw new Error(`Push worker error (${res.status}): ${text}`);
  }
  return res.json().catch(()=>({ok:true}));
 }
};
