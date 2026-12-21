
const $=s=>document.querySelector(s);
const read=(key)=>{try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return []}};
const save=(key,val)=>localStorage.setItem(key,JSON.stringify(val));
let cloudAspirations=[]; let cloudMenfess=[];
const activeAspirasiWatchers=new Map();
const NOTIFY_CODES_KEY='sava_notify_ticket_codes_v1';
const getNotifyCodes=()=>{try{return JSON.parse(localStorage.getItem(NOTIFY_CODES_KEY)||'[]')}catch{return []}};
const saveNotifyCode=code=>{const codes=getNotifyCodes();if(!codes.includes(code)){codes.push(code);localStorage.setItem(NOTIFY_CODES_KEY,JSON.stringify(codes));}};
function notifyResponse(item){if(!item?.notifyOnResponse||!item.response||!('Notification' in window)||Notification.permission!=='granted')return;const key='sava_notified_'+item.code+'_'+item.response;if(localStorage.getItem(key))return;new Notification('Aspirasi kamu telah ditanggapi OSIS',{body:`${item.title}: ${item.response}`,tag:item.code});localStorage.setItem(key,'yes');}
function watchAspirasi(){ /* Notifikasi berjalan melalui Firebase Cloud Messaging, termasuk saat situs ditutup. */ }
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2500)}
function ticketCode(){const chars='ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';const bytes=crypto.getRandomValues(new Uint8Array(4));return 'SAVA-'+Array.from(bytes,b=>chars[b%chars.length]).join('')}
function refresh(){
 const a=cloudAspirations,m=cloudMenfess;
 ['#heroCount','#statAspirasi'].forEach(s=>$(s).textContent=a.length);
 ['#heroMenfess','#statMenfess'].forEach(s=>$(s).textContent=m.length);
 renderAdmin();renderMenfess();renderAdminMenfess();
}
const aspAnon=$('#aspAnon'), aspName=$('#aspName');
aspAnon.addEventListener('change',()=>{
  if(aspAnon.checked){
    aspName.value='Anonim';
    aspName.readOnly=true;
    aspName.classList.add('is-anonymous');
  }else{
    aspName.value='';
    aspName.readOnly=false;
    aspName.classList.remove('is-anonymous');
    aspName.focus();
  }
});
$('#aspirationForm').addEventListener('reset',()=>{
  requestAnimationFrame(()=>{
    aspName.readOnly=false;
    aspName.classList.remove('is-anonymous');
  });
});
$('#aspirationForm').addEventListener('submit',async e=>{
 e.preventDefault(); const button=e.target.querySelector('button[type=submit]'); button.disabled=true;
 try {
  const anonymous=$('#aspAnon').checked;
  const wantsNotification=$('#aspNotify').checked;
   if(wantsNotification&&('Notification' in window)&&Notification.permission==='default'){const permission=await Notification.requestPermission();if(permission!=='granted')toast('Izin notifikasi tidak diberikan. Aspirasi tetap bisa dikirim.');}
   const item={code:ticketCode(),category:$('#aspCategory').value,name:anonymous?'Anonim':($('#aspName').value.trim()||'Anonim'),anonymous,title:$('#aspTitle').value.trim(),message:$('#aspMessage').value.trim(),date:new Date().toISOString(),status:'Baru',notifyOnResponse:wantsNotification&&('Notification' in window)&&Notification.permission==='granted'};
  if(!window.savaDB) throw new Error('Firebase belum siap. Coba beberapa saat lagi.');
  await window.savaDB.addAspirasi(item); cloudAspirations.unshift(item);
   let pushEnabled=false;
   if(item.notifyOnResponse){
    try { pushEnabled=!!(await window.savaPush?.registerTicket(item.code)); }
    catch(pushError){ console.warn('FCM registration failed:',pushError); }
    if(!pushEnabled){ try{await window.savaDB.setAspirasiNotify(item.code,false);}catch(_){} }
   }
  $('#aspResult').classList.add('show');$('#aspResult').innerHTML=`<b>Terima kasih, aspirasi berhasil dikirim.</b><p>Kode tiket kamu:</p><div class="ticket">${item.code}</div><p class="hint">Simpan kode ini untuk melacak status aspirasi dari perangkat mana pun.${pushEnabled?' Notifikasi push aktif; pemberitahuan tetap dapat masuk saat website ditutup.':(item.notifyOnResponse?' Notifikasi belum aktif di perangkat ini. Periksa izin notifikasi dan konfigurasi FCM.':'')}</p><button class="btn secondary" type="button" id="copyTicket">Salin kode</button>`;
  $('#copyTicket').onclick=()=>{navigator.clipboard?.writeText(item.code).then(()=>toast('Kode tiket disalin.')).catch(()=>toast('Salin kode tiket secara manual.'))};
  e.target.reset();refresh();toast('Aspirasi berhasil dikirim ke Firestore.');
 } catch(err) { toast('Gagal mengirim: '+(err.message||'Periksa koneksi dan Firestore Rules.')); }
 finally {button.disabled=false;}
});
async function track(){
 const code=$('#ticketInput').value.trim().toUpperCase(); if(!code)return;
 $('#trackResult').textContent='Sedang mencari tiket...';
 try { const item=await window.savaDB.getAspirasiByCode(code);
   $('#trackResult').innerHTML=item?`<div><b>${escapeHTML(item.title)}</b><p>${escapeHTML(item.category)} · ${new Date(item.date).toLocaleDateString('id-ID')}</p><span class="status">${escapeHTML(item.status)}</span><p>${escapeHTML(item.message)}</p>${item.response?`<div class="entry-response"><b>Tanggapan OSIS:</b><p>${escapeHTML(item.response)}</p></div>`:''}<span class="hint">Kode: ${escapeHTML(item.code)}${item.notifyOnResponse?' · Notifikasi tanggapan aktif':''}</span></div>`:'Kode tiket tidak ditemukan.';
 } catch(err){$('#trackResult').textContent='Tidak bisa melacak tiket. Pastikan Firestore Rules mengizinkan pembacaan tiket berdasarkan kode.';}
}
$('#trackBtn').addEventListener('click',track);$('#ticketInput').addEventListener('keydown',e=>{if(e.key==='Enter')track()});
function spotifyTrackUrl(raw){
 try{
  const u=new URL(raw);
  if(!['open.spotify.com','www.open.spotify.com'].includes(u.hostname)) return null;
  const m=u.pathname.match(/^\/(?:intl-[a-z]{2}\/)?track\/([A-Za-z0-9]+)\/?$/);
  return m?{id:m[1],url:u.href}:null;
 }catch{return null;}
}
let mfViewChange=0;
function showMfView(which){
 const views=[['compose',$('#mfComposeView')],['feed',$('#mfFeedView')],['home',$('.mf-actions')]];
 const target=which||'home', token=++mfViewChange;
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const current=views.find(([,el])=>!el.hidden);
 if(current && current[0]===target) return;
 const reveal=()=>{
   if(token!==mfViewChange)return;
   views.forEach(([name,el])=>{
     el.classList.remove('mf-enter','mf-exit');
     el.hidden=name!==target;
   });
   if(target==='feed') renderMenfess();
   const next=views.find(([name])=>name===target)?.[1];
   if(next && !reduced){
     void next.offsetWidth;
     next.classList.add('mf-enter');
     next.addEventListener('animationend',()=>next.classList.remove('mf-enter'),{once:true});
   }
 };
 if(current && !reduced){
   current[1].classList.add('mf-exit');
   setTimeout(reveal,160);
 } else reveal();
}
function showMenfessSuccess(){
 const old=document.querySelector('.mf-success-overlay');
 if(old) old.remove();
 const overlay=document.createElement('div');
 overlay.className='mf-success-overlay';
 overlay.innerHTML=`<div class="mf-success-box" role="dialog" aria-modal="true" aria-labelledby="mfSuccessTitle" tabindex="-1">
 <div class="mf-success-icon" aria-hidden="true">✓</div>
 <h3 id="mfSuccessTitle">Pesan berhasil dikirim!</h3>
 <p>Menfess kamu sudah terkirim. Terima kasih sudah menyebarkan hal baik!</p>
 <button type="button" class="btn primary mf-success-close">Oke, lanjut</button></div>`;
 const previous=document.activeElement;
 document.body.appendChild(overlay);
 document.body.classList.add('mf-success-open');
 const close=()=>{
   if(overlay.classList.contains('closing'))return;
   overlay.classList.add('closing');
   document.removeEventListener('keydown',onKey);
   setTimeout(()=>{overlay.remove();document.body.classList.remove('mf-success-open');previous?.focus({preventScroll:true});},220);
 };
 const onKey=e=>{
   if(e.key==='Escape')close();
   if(e.key==='Tab'){e.preventDefault();overlay.querySelector('button').focus();}
 };
 overlay.querySelector('button').addEventListener('click',close);
 overlay.addEventListener('click',e=>{if(e.target===overlay)close();});
 document.addEventListener('keydown',onKey);
 overlay.querySelector('button').focus({preventScroll:true});
}
$('#showMfCompose').addEventListener('click',()=>showMfView('compose'));
$('#showMfFeed').addEventListener('click',()=>showMfView('feed'));
$('#mfBackFromCompose').addEventListener('click',()=>showMfView(null));
$('#mfBackFromFeed').addEventListener('click',()=>showMfView(null));
$('#menfessForm').addEventListener('submit',async e=>{
 e.preventDefault(); const button=e.target.querySelector('button[type=submit]');button.disabled=true;
 try {
  const rawSpotify=$('#mfSpotify').value.trim();
  const spotify=rawSpotify?spotifyTrackUrl(rawSpotify):null;
  if(rawSpotify&&!spotify) throw new Error('Link harus berupa tautan lagu Spotify yang valid.');
  const item={name:$('#mfName').value.trim()||'Anonim',message:$('#mfMessage').value.trim(),spotifyUrl:spotify?.url||'',date:new Date().toISOString()};
  if(!window.savaDB) throw new Error('Firebase belum siap.');
  await window.savaDB.addMenfess(item);
  cloudMenfess.unshift(item);e.target.reset();refresh();showMfView('feed');showMenfessSuccess();
 } catch(err){toast(err.message||'Gagal mengirim. Periksa koneksi dan Firestore Rules.');}
 finally{button.disabled=false;}
});
function renderMenfess(){
 const q=($('#mfSearch')?.value||'').toLowerCase(),items=cloudMenfess.filter(x=>(x.message+x.name).toLowerCase().includes(q));
 $('#postList').innerHTML=items.length?items.map(x=>{
  const spotify=spotifyTrackUrl(x.spotifyUrl||'');
  const player=spotify?`<iframe class="mf-spotify" src="https://open.spotify.com/embed/track/${encodeURIComponent(spotify.id)}" title="Pemutar Spotify" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe><a class="mf-track-link" href="${escapeHTML(spotify.url)}" target="_blank" rel="noopener noreferrer">Buka lagu di Spotify ↗</a>`:'';
  return `<article class="post"><div class="post-top"><b>${escapeHTML(x.name)}</b><span>${new Date(x.date).toLocaleDateString('id-ID')} · <span class="posttag">Pesan positif</span></span></div><p>${escapeHTML(x.message)}</p>${player}</article>`;
 }).join(''):'<div class="empty">Belum ada pesan. Jadilah yang pertama menyebarkan hal baik!</div>';
}
function renderAdmin(){
 const q=($('#adminSearch')?.value||'').toLowerCase(),items=cloudAspirations.filter(x=>(x.title+x.category+x.code+x.message).toLowerCase().includes(q));
 $('#adminList').innerHTML=items.length?items.map(x=>`<article class="entry" data-doc-id="${escapeHTML(x.id||x.code)}"><div class="entry-head"><b>${escapeHTML(x.title)}</b><span class="status">${escapeHTML(x.status)}</span></div><p>${escapeHTML(x.message)}</p><div class="hint">${escapeHTML(x.code)} · ${escapeHTML(x.category)} · ${escapeHTML(x.name)} · ${new Date(x.date).toLocaleString('id-ID')}</div>${x.response?`<div class="entry-response"><b>Tanggapan tersimpan:</b><p>${escapeHTML(x.response)}</p></div>`:''}<div class="entry-actions"><select class="admin-status" aria-label="Ubah status"><option ${x.status==='Baru'?'selected':''}>Baru</option><option ${x.status==='Diproses'?'selected':''}>Diproses</option><option ${x.status==='Selesai'?'selected':''}>Selesai</option></select><textarea class="admin-response" maxlength="1200" placeholder="Tulis tanggapan untuk siswa...">${escapeHTML(x.response||'')}</textarea><button class="btn primary save-entry" type="button">Simpan tanggapan & status</button><button class="btn danger delete-entry" type="button">Hapus aspirasi</button></div></article>`).join(''):'<div class="empty">Belum ada aspirasi masuk.</div>';
}

// Expand an individual Menfess card; clicking the backdrop closes it.
function closeMenfessCard(){
 const overlay=document.querySelector('.mf-card-overlay');
 if(!overlay)return;
 overlay.classList.remove('open');
 document.body.classList.remove('mf-card-open');
 setTimeout(()=>overlay.remove(),190);
}
$('#postList').addEventListener('click',e=>{
 const card=e.target.closest('.post');
 if(!card || e.target.closest('a,button,input,textarea,select,iframe'))return;
 if(document.querySelector('.mf-card-overlay'))return;
 const overlay=document.createElement('div');
 overlay.className='mf-card-overlay';
 overlay.setAttribute('role','presentation');
 const expanded=card.cloneNode(true);
 expanded.classList.add('post-expanded');
 expanded.setAttribute('role','dialog');
 expanded.setAttribute('aria-modal','true');
 expanded.setAttribute('aria-label','Detail pesan Menfess');
 expanded.setAttribute('tabindex','-1');
 overlay.appendChild(expanded);
 overlay.addEventListener('click',event=>{
  if(event.target===overlay)closeMenfessCard();
 });
 expanded.addEventListener('click',event=>event.stopPropagation());
 document.body.appendChild(overlay);
 document.body.classList.add('mf-card-open');
 requestAnimationFrame(()=>overlay.classList.add('open'));
 expanded.focus({preventScroll:true});
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape' && document.querySelector('.mf-card-overlay'))closeMenfessCard();
});

$('#mfSearch').addEventListener('input',renderMenfess);$('#adminSearch').addEventListener('input',renderAdmin);
// Pulihkan pemantauan tiket yang pernah memilih notifikasi pada browser ini.
// FCM mengirim notifikasi dari server; browser tidak perlu membuka listener Firestore.
$('#adminList').addEventListener('click',async e=>{
 const card=e.target.closest('.entry'); if(!card)return;
 const id=card.dataset.docId;
 if(e.target.closest('.save-entry')){
  const btn=e.target.closest('.save-entry');btn.disabled=true;
  try{await window.savaDB.updateAspirasi(id,card.querySelector('.admin-status').value,card.querySelector('.admin-response').value);const row=cloudAspirations.find(x=>(x.id||x.code)===id);if(row){row.status=card.querySelector('.admin-status').value;row.response=card.querySelector('.admin-response').value.trim();}renderAdmin();toast('Tanggapan dan status berhasil disimpan.');}
  catch(err){toast('Gagal menyimpan. Periksa Firestore Rules dan koneksi.');btn.disabled=false;}
 }
 if(e.target.closest('.delete-entry')){
  if(!await confirmDelete('aspirasi'))return;
  const btn=e.target.closest('.delete-entry');btn.disabled=true;
  try{await window.savaDB.deleteAspirasi(id);cloudAspirations=cloudAspirations.filter(x=>(x.id||x.code)!==id);refresh();toast('Aspirasi berhasil dihapus dari Firestore.');}
  catch(err){toast('Gagal menghapus. Periksa Firestore Rules dan koneksi.');btn.disabled=false;}
 }
});
$('#exportBtn').addEventListener('click',()=>{
 const rows=cloudAspirations;if(!rows.length){toast('Belum ada data untuk diekspor.');return}
 const cols=['code','date','category','name','title','message','status'];const csv=[cols.join(','),...rows.map(r=>cols.map(k=>'"'+String(r[k]??'').replace(/"/g,'""')+'"').join(','))].join('\n');
 const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='savastalk-aspirasi.csv';a.click();URL.revokeObjectURL(url);toast('File CSV berhasil disiapkan.');
});
$('#themeBtn').addEventListener('click',()=>{document.body.classList.toggle('dark');try { localStorage.setItem('sava_theme',document.body.classList.contains('dark')?'dark':'light'); } catch (_) {}$('#themeBtn').textContent=document.body.classList.contains('dark')?'☀':'☾'});
try { if(localStorage.getItem('sava_theme')==='dark'){document.body.classList.add('dark');$('#themeBtn').textContent='☀'} } catch (_) {}
const menuTrigger=$('#menuTrigger'),topMenu=$('#topMenu');
function setMenuOpen(open){
  topMenu.classList.toggle('open',open);
  menuTrigger.setAttribute('aria-expanded',String(open));
}
// Toggle menu from the three-dot button.
menuTrigger.addEventListener('click',e=>{
  e.stopPropagation();
  setMenuOpen(!topMenu.classList.contains('open'));
});
// Close when the user clicks anywhere outside the menu.
document.addEventListener('click',e=>{
  if(!e.target.closest('.menu-wrap')) setMenuOpen(false);
});
// Close after choosing a menu destination.
topMenu.querySelectorAll('[data-target]').forEach(btn=>btn.addEventListener('click',()=>{
  document.querySelector(btn.dataset.target)?.scrollIntoView({behavior:'smooth'});
  setMenuOpen(false);
}));
// Theme control remains available through the moon button in the header.
// Keyboard accessibility.
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && topMenu.classList.contains('open')){
    setMenuOpen(false);
    menuTrigger.focus();
  }
});
window.addEventListener('sava-menfess-loaded',e=>{cloudMenfess=e.detail;refresh();});
window.addEventListener('sava-aspirasi-loaded',e=>{cloudAspirations=e.detail;refresh();});
$('#year').textContent=new Date().getFullYear();refresh();



(function(){
  document.body.classList.add('single-view');
  const pageIds=['home','fitur','aspirasi','lacak','menfess','osis','tutorial','keterangan','peraturan'];
  const views=[...document.querySelectorAll('.page-view')];
  function showPage(id, updateHash=true){
    if(!pageIds.includes(id)) id='home';
    views.forEach(v=>v.classList.toggle('active-view',v.dataset.page===id));
    const nav=document.querySelector('.navlinks');
    document.querySelectorAll('.navlinks [data-page-link]').forEach(a=>{
      if(a.dataset.pageLink===id) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');
    });
    // Move one shared glass pill instead of animating each navigation item.
    if(nav){
      const active=nav.querySelector('[aria-current="page"]');
      if(active){
        const navBox=nav.getBoundingClientRect(), itemBox=active.getBoundingClientRect();
        nav.style.setProperty('--nav-pill-x',`${itemBox.left-navBox.left+nav.scrollLeft}px`);
        nav.style.setProperty('--nav-pill-w',`${itemBox.width}px`);
      }
    }
    if(updateHash && location.hash !== '#'+id) history.replaceState(null,'','#'+id);
    document.getElementById('topMenu')?.classList.remove('open');
    document.getElementById('menuTrigger')?.setAttribute('aria-expanded','false');
    if(window.scrollY>0) window.scrollTo(0,0);
  }
  document.addEventListener('click',e=>{
    const pageLink=e.target.closest('[data-page-link]');
    if(pageLink){e.preventDefault();showPage(pageLink.dataset.pageLink);return;}
    const target=e.target.closest('[data-target]');
    if(target){e.preventDefault();showPage(target.dataset.target.replace(/^#/,''));return;}
    const hashLink=e.target.closest('a[href^="#"]');
    if(hashLink){const id=hashLink.getAttribute('href').slice(1);if(pageIds.includes(id)){e.preventDefault();showPage(id);}}
  });
  window.addEventListener('hashchange',()=>showPage(location.hash.slice(1),false));
  showPage(location.hash.slice(1)||'home',false);

  // Logo bersifat global: semua pengunjung melihat file yang sama dari repo GitHub.
  // Ganti path assets/logo.png pada HTML jika nama/lokasi file logonya berbeda.
})();




// Dashboard moderation: only shown inside the authenticated OSIS dashboard.
function renderAdminMenfess(){
 const list=document.getElementById('adminMenfessList');
 if(!list)return;
 list.innerHTML=cloudMenfess.length?cloudMenfess.map(x=>`<article class="entry" data-mf-id="${escapeHTML(x.id||'')}"><div class="entry-head"><b>${escapeHTML(x.name)}</b><span class="status">Menfess</span></div><p>${escapeHTML(x.message)}</p><div class="hint">${escapeHTML(new Date(x.date).toLocaleString('id-ID'))}</div><button type="button" class="btn danger delete-mf">Hapus menfess</button></article>`).join(''):'<div class="empty">Belum ada menfess.</div>';
}
let deleteDialogOpen=false;
function confirmDelete(kind){
 if(deleteDialogOpen)return Promise.resolve(false);
 deleteDialogOpen=true;
 return new Promise(resolve=>{
  const previous=document.activeElement;
  const overlay=document.createElement('div');
  overlay.className='delete-overlay';
  overlay.innerHTML=`<div class="delete-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-title" aria-describedby="delete-desc"><div class="delete-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M9 6V4h6v2M6 6l1 14h10l1-14M10 10v6m4-6v6"/></svg></div><h2 id="delete-title">Hapus ${kind}?</h2><p id="delete-desc">Pesan ini akan dihapus secara permanen dan tidak dapat dikembalikan.</p><div class="delete-actions"><button type="button" class="delete-cancel">Batal</button><button type="button" class="delete-confirm">Ya, hapus</button></div></div>`;
  const cancel=overlay.querySelector('.delete-cancel'),ok=overlay.querySelector('.delete-confirm');
  let closed=false;
  function finish(value){
   if(closed)return;closed=true;
   document.removeEventListener('keydown',key);
   overlay.classList.remove('visible');
   setTimeout(()=>{overlay.remove();deleteDialogOpen=false;previous?.focus?.();resolve(value);},180);
  }
  function key(e){
   if(e.key==='Escape'){e.preventDefault();finish(false);}
   if(e.key==='Tab'){e.preventDefault();(document.activeElement===cancel?ok:cancel).focus();}
  }
  cancel.addEventListener('click',()=>finish(false));
  ok.addEventListener('click',()=>finish(true));
  overlay.addEventListener('click',e=>{if(e.target===overlay)finish(false);});
  document.addEventListener('keydown',key);
  document.body.appendChild(overlay);
  requestAnimationFrame(()=>overlay.classList.add('visible'));
  cancel.focus();
 });
}
document.getElementById('adminMenfessList')?.addEventListener('click',async e=>{
 const btn=e.target.closest('.delete-mf');if(!btn)return;
 const id=btn.closest('[data-mf-id]')?.dataset.mfId;if(!id)return;
 if(!await confirmDelete('menfess'))return;
 btn.disabled=true;
 try{
  await window.savaDB.deleteMenfess(id);
  cloudMenfess=cloudMenfess.filter(x=>x.id!==id);
  window.cloudMenfessCache=cloudMenfess;
  refresh();toast('Menfess berhasil dihapus.');
 }catch(err){btn.disabled=false;toast('Gagal menghapus menfess. Periksa koneksi dan Firestore Rules.');}
});
