
const $=s=>document.querySelector(s);
const read=(key)=>{try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return []}};
const save=(key,val)=>{try{localStorage.setItem(key,JSON.stringify(val))}catch{}};
let cloudAspirations=[]; let cloudMenfess=[]; let laporan=[]; let adminTypeFilter='all';
let aspirasiLoaded=false; let publicStats={aspirasi:0,laporan:0};
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2500)}
function ticketCode(){const chars='ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';const bytes=crypto.getRandomValues(new Uint8Array(6));return 'SAVA-'+Array.from(bytes,b=>chars[b%chars.length]).join('')}
// shortcut: jeda hanya di browser, bisa diakali; aktifkan Firebase App Check kalau ada spam sungguhan.
function cekJeda(k){const s=Math.ceil((60000-(Date.now()-Number(read('jeda_'+k)||0)))/1000);if(s>0)throw new Error(`Tunggu ${s} detik sebelum mengirim lagi.`)}
function isLaporanItem(x){return x?.type==='laporan'}
function refresh(){
 const a=cloudAspirations.filter(x=>!isLaporanItem(x)),l=cloudAspirations.filter(isLaporanItem),m=cloudMenfess;
 const aspCount=aspirasiLoaded?a.length:Math.max(publicStats.aspirasi,a.length);
 const lprCount=aspirasiLoaded?l.length:Math.max(publicStats.laporan,l.length);
 ['#heroCount','#statAspirasi'].forEach(s=>{const el=$(s);if(el)el.textContent=aspCount;});
 ['#heroLaporan','#statLaporan'].forEach(s=>{const el=$(s);if(el)el.textContent=lprCount;});
 ['#heroMenfess','#statMenfess'].forEach(s=>{const el=$(s);if(el)el.textContent=m.length;});
 renderAdmin();renderMenfess();renderAdminMenfess();
}
function bindAnonToggle(checkbox,input,form){
 if(!checkbox||!input||!form)return;
 checkbox.addEventListener('change',()=>{
   if(checkbox.checked){
     input.value='Anonim';
     input.readOnly=true;
     input.classList.add('is-anonymous');
   }else{
     input.value='';
     input.readOnly=false;
     input.classList.remove('is-anonymous');
     input.focus();
   }
 });
 form.addEventListener('reset',()=>{
   requestAnimationFrame(()=>{
     input.readOnly=false;
     input.classList.remove('is-anonymous');
   });
 });
}
bindAnonToggle($('#aspAnon'),$('#aspName'),$('#aspirationForm'));
bindAnonToggle($('#lprAnon'),$('#lprName'),$('#laporanForm'));
function cekPrivasiTelepon(...texts){
 const combined=texts.filter(Boolean).join(' ');
 if(/(?:\+62|62|08)\d{7,12}/.test(combined.replace(/[\s-]/g,''))) throw new Error('Jangan mencantumkan nomor telepon atau kontak pribadi.');
 return combined;
}
function cekKataKasar(...texts){
 const combined=cekPrivasiTelepon(...texts);
 const bad=/\b(anjing|anjir|anjg|asu|bangsat|bgst|babi|bajingan|bego|tolol|goblok|idiot|kontol|kntl|memek|mmk|ngentot|ngentd|entot|pepek|perek|pelacur|jablay|jembut|jancok|jancuk|tai|taik|brengsek|kampret|keparat|monyet|kunyuk|bacot|bacod|pantek|puki|kimak|lonte|sundal|pecun)\b/i;
 if(bad.test(combined)) throw new Error('Pesan mengandung kata yang kurang pantas. Yuk gunakan bahasa yang sopan.');
}
$('#aspirationForm').addEventListener('submit',async e=>{
 e.preventDefault(); const button=e.target.querySelector('button[type=submit]'); button.disabled=true;
 try {
  cekJeda('asp');
  const anonymous=$('#aspAnon').checked;
  const name=anonymous?'Anonim':($('#aspName').value.trim()||'Anonim');
  const title=$('#aspTitle').value.trim(),message=$('#aspMessage').value.trim();
  cekKataKasar(title,message,anonymous?'':name);
  const item={code:ticketCode(),type:'aspirasi',category:$('#aspCategory').value,name,anonymous,title,message,date:new Date().toISOString(),status:'Baru'};
  if(!window.savaDB) throw new Error('Firebase belum siap. Coba beberapa saat lagi.');
  await window.savaDB.addAspirasi(item); save('jeda_asp',Date.now()); cloudAspirations.unshift(item);
  if(aspirasiLoaded) window.savaDB.syncPublicStats?.(cloudAspirations); else { publicStats.aspirasi+=1; window.savaDB.incrementPublicStat?.('aspirasi'); }
  watchTicket(item); renderMyTickets();
  $('#aspResult').classList.add('show');$('#aspResult').innerHTML=`<b>Terima kasih, aspirasi berhasil dikirim.</b><p>Kode tiket kamu:</p><div class="ticket">${item.code}</div><p class="hint">Simpan kode ini untuk melacak status aspirasi. Tiket ini otomatis dipantau untuk notifikasi tanggapan OSIS.</p><button class="btn secondary" type="button" id="copyTicket">Salin kode</button>`;
  $('#copyTicket').onclick=()=>{navigator.clipboard?.writeText(item.code).then(()=>toast('Kode tiket disalin.')).catch(()=>toast('Salin kode tiket secara manual.'))};
  e.target.reset();refresh();toast('Aspirasi berhasil dikirim ke Firestore.');
 } catch(err) { toast('Gagal mengirim: '+(err.message||'Periksa koneksi dan Firestore Rules.')); }
 finally {button.disabled=false;}
});
$('#laporanForm')?.addEventListener('submit',async e=>{
 e.preventDefault(); const button=e.target.querySelector('button[type=submit]'); button.disabled=true;
 try {
  cekJeda('lpr');
  const anonymous=$('#lprAnon').checked;
  const name=anonymous?'Anonim':($('#lprName').value.trim()||'Anonim');
  const category=$('#lprType').value;
  const chronology=$('#lprChronology').value.trim();
  cekPrivasiTelepon(chronology,anonymous?'':name);
  const title=`Laporan: ${category}`;
  const item={code:ticketCode(),type:'laporan',category,name,anonymous,title,message:chronology,date:new Date().toISOString(),status:'Baru'};
  if(!window.savaDB) throw new Error('Firebase belum siap. Coba beberapa saat lagi.');
  await window.savaDB.addAspirasi(item); save('jeda_lpr',Date.now()); cloudAspirations.unshift(item);
  if(aspirasiLoaded) window.savaDB.syncPublicStats?.(cloudAspirations); else { publicStats.laporan+=1; window.savaDB.incrementPublicStat?.('laporan'); }
  watchTicket(item); renderMyTickets();
  $('#lprResult').classList.add('show');$('#lprResult').innerHTML=`<b>Terima kasih, laporan kamu berhasil dikirim.</b><p>Kode tiket laporan:</p><div class="ticket">${item.code}</div><p class="hint">Laporanmu masuk ke dashboard admin secara privat dan tidak ditampilkan di papan publik. Simpan kode ini untuk memantau tindak lanjut.</p><button class="btn secondary" type="button" id="copyLaporanTicket">Salin kode</button>`;
  $('#copyLaporanTicket').onclick=()=>{navigator.clipboard?.writeText(item.code).then(()=>toast('Kode tiket laporan disalin.')).catch(()=>toast('Salin kode tiket secara manual.'))};
  e.target.reset();refresh();toast('Laporan berhasil dikirim.');
 } catch(err) { toast('Gagal mengirim laporan: '+(err.message||'Periksa koneksi dan Firestore Rules.')); }
 finally {button.disabled=false;}
});
async function track(){
 const code=$('#ticketInput').value.trim().toUpperCase(); if(!code)return;
 $('#trackResult').textContent='Sedang mencari tiket...';
 try { const item=await window.savaDB.getAspirasiByCode(code);
  if(!item){$('#trackResult').textContent='Kode tiket tidak ditemukan.';return;}
  syncTicketUpdate(item,{notify:false});
  const watched=isTicketWatched(item.code);
  const statusClass=item.status==='Selesai'?'status done':'status';
  const typeBadge=isLaporanItem(item)?'<span class="type-badge laporan">Laporan</span> ':'<span class="type-badge aspirasi">Aspirasi</span> ';
  $('#trackResult').innerHTML=`<div><div class="entry-title-wrap">${typeBadge}<b>${escapeHTML(item.title)}</b></div><p>${escapeHTML(item.category)} · ${new Date(item.date).toLocaleDateString('id-ID')}</p><span class="${statusClass}">${escapeHTML(item.status)}</span><p>${escapeHTML(item.message)}</p>${item.response?`<div class="entry-response"><b>Tanggapan OSIS:</b><p>${escapeHTML(item.response)}</p></div>`:''}<span class="hint">Kode: ${escapeHTML(item.code)}</span><div class="track-watch-row"><span class="hint">${watched?'Tiket ini sedang dipantau untuk notifikasi tanggapan OSIS.':'Pantau tiket ini untuk dapat notifikasi saat OSIS menanggapi.'}</span><button type="button" class="btn ${watched?'outline':'secondary'} watch-btn" id="trackWatchBtn">${watched?'✓ Sedang Dipantau':'<svg class="sava-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg> Pantau Tanggapan'}</button></div></div>`;
  $('#trackWatchBtn')?.addEventListener('click',()=>{
   if(isTicketWatched(item.code)){unwatchTicket(item.code);toast('Pemantauan tiket dihentikan.');}
   else{watchTicket(item);toast('Tiket dipantau! Kamu akan diberi tahu jika OSIS menanggapi.');}
   track();
  });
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
  cekJeda('mf');
  const rawSpotify=$('#mfSpotify').value.trim();
  const spotify=rawSpotify?spotifyTrackUrl(rawSpotify):null;
  if(rawSpotify&&!spotify) throw new Error('Link harus berupa tautan lagu Spotify yang valid.');
  const name=$('#mfName').value.trim()||'Anonim',to=($('#mfTo')?.value||'').trim()||'Umum',message=$('#mfMessage').value.trim();
  cekKataKasar(name,to,message);
  const item={name,to,message,spotifyUrl:spotify?.url||'',date:new Date().toISOString()};
  if(!window.savaDB) throw new Error('Firebase belum siap.');
  await window.savaDB.addMenfess(item);
  save('jeda_mf',Date.now());cloudMenfess.unshift(item);e.target.reset();refresh();showMfView('feed');showMenfessSuccess();
 } catch(err){toast(err.message||'Gagal mengirim. Periksa koneksi dan Firestore Rules.');}
 finally{button.disabled=false;}
});
function renderMenfess(){
 const q=($('#mfSearch')?.value||'').toLowerCase(),items=cloudMenfess.filter(x=>(x.message+x.name+(x.to||'')).toLowerCase().includes(q));
 $('#postList').innerHTML=items.length?items.map(x=>{
  const spotify=spotifyTrackUrl(x.spotifyUrl||'');
  const player=spotify?`<iframe class="mf-spotify" src="https://open.spotify.com/embed/track/${encodeURIComponent(spotify.id)}" title="Pemutar Spotify" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe><a class="mf-track-link" href="${escapeHTML(spotify.url)}" target="_blank" rel="noopener noreferrer">Buka lagu di Spotify ↗</a>`:'';
  const shareBtn=spotify
   ?`<button type="button" class="share-mf-img share-mf-vid" data-mode="video" data-name="${escapeHTML(x.name)}" data-to="${escapeHTML(x.to||'Umum')}" data-msg="${escapeHTML(x.message)}" data-date="${escapeHTML(new Date(x.date).toLocaleDateString('id-ID'))}" data-spotify="${escapeHTML(spotify.url)}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="14" height="14" rx="2"/><polygon points="21 8 17 12 21 16 21 8"/></svg> Simpan Video</button>`
   :`<button type="button" class="share-mf-img" data-mode="image" data-name="${escapeHTML(x.name)}" data-to="${escapeHTML(x.to||'Umum')}" data-msg="${escapeHTML(x.message)}" data-date="${escapeHTML(new Date(x.date).toLocaleDateString('id-ID'))}" data-spotify=""><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg> Simpan Gambar</button>`;
  const reportBtn=x.id?`<button type="button" class="lapor" data-id="${escapeHTML(x.id)}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2 21h20zM12 10v5m0 3h.01"/></svg> Laporkan</button>`:'';
  return `<article class="post"><div class="post-top"><b>${escapeHTML(x.name)}</b><span>${new Date(x.date).toLocaleDateString('id-ID')} · <span class="posttag">Pesan positif</span></span></div><div class="post-to-row"><span class="post-to-badge">Untuk: ${escapeHTML(x.to||'Umum')}</span></div><p>${escapeHTML(x.message)}</p>${player}<div class="mf-expanded-actions">${shareBtn}${reportBtn}</div></article>`;
 }).join(''):'<div class="empty">Belum ada pesan. Jadilah yang pertama menyebarkan hal baik!</div>';
}
function getFilteredAdminItems(){
 const q=($('#adminSearch')?.value||'').toLowerCase(),st=$('#adminStatusFilter')?.value||'',cat=$('#adminCatFilter')?.value||'';
 return cloudAspirations.filter(x=>{
  const isLpr=isLaporanItem(x);
  if(adminTypeFilter==='aspirasi' && isLpr) return false;
  if(adminTypeFilter==='laporan' && !isLpr) return false;
  if(st && x.status!==st) return false;
  if(cat && x.category!==cat) return false;
  const hay=(x.title+' '+x.category+' '+x.code+' '+x.message+' '+x.name+' '+(isLpr?'laporan':'aspirasi')).toLowerCase();
  return hay.includes(q);
 });
}
function renderAdmin(){
 const totalAll=cloudAspirations.length;
 const totalLpr=cloudAspirations.filter(isLaporanItem).length;
 const totalAsp=totalAll-totalLpr;
 if($('#countAll')) $('#countAll').textContent=totalAll;
 if($('#countAsp')) $('#countAsp').textContent=totalAsp;
 if($('#countLpr')) $('#countLpr').textContent=totalLpr;
 if($('#adminListHeading')) $('#adminListHeading').textContent=adminTypeFilter==='aspirasi'?'Aspirasi masuk':adminTypeFilter==='laporan'?'Laporan masuk':'Aspirasi & laporan masuk';
 const gAsp=$('#catGroupAspirasi'),gLpr=$('#catGroupLaporan');
 if(gAsp) gAsp.hidden=gAsp.disabled=adminTypeFilter==='laporan';
 if(gLpr) gLpr.hidden=gLpr.disabled=adminTypeFilter==='aspirasi';
 const items=getFilteredAdminItems();
 const emptyLabel=adminTypeFilter==='laporan'?'Belum ada laporan masuk.':adminTypeFilter==='aspirasi'?'Belum ada aspirasi masuk.':'Belum ada aspirasi atau laporan masuk.';
 $('#adminList').innerHTML=items.length?items.map(x=>{
  const isLpr=isLaporanItem(x);
  const badge=isLpr?'<span class="type-badge laporan">Laporan</span>':'<span class="type-badge aspirasi">Aspirasi</span>';
  const bodyHtml=isLpr?`<span class="entry-kronologi-label">Kronologi kejadian</span><p>${escapeHTML(x.message)}</p>`:`<p>${escapeHTML(x.message)}</p>`;
  const papanBtn=!isLpr && x.status==='Selesai'?`<button type="button" class="btn outline toggle-papan">${x.papanId?'Turunkan dari papan':'Tampilkan di papan'}</button>`:'';
  const delLabel=isLpr?'Hapus laporan':'Hapus aspirasi';
  return `<article class="entry${isLpr?' entry-laporan':''}" data-doc-id="${escapeHTML(x.id||x.code)}" data-entry-type="${isLpr?'laporan':'aspirasi'}"><div class="entry-head"><div class="entry-title-wrap">${badge}<b>${escapeHTML(x.title)}</b></div><span class="status${x.status==='Selesai'?' done':''}">${escapeHTML(x.status)}</span></div>${bodyHtml}<div class="hint">${escapeHTML(x.code)} · ${isLpr?'Jenis':'Kategori'}: ${escapeHTML(x.category)} · ${isLpr?'Pelapor':'Pengirim'}: ${escapeHTML(x.name)} · ${new Date(x.date).toLocaleString('id-ID')}</div>${x.response?`<div class="entry-response"><b>Tanggapan tersimpan:</b><p>${escapeHTML(x.response)}</p></div>`:''}<div class="entry-actions"><select class="admin-status" aria-label="Ubah status"><option ${x.status==='Baru'?'selected':''}>Baru</option><option ${x.status==='Diproses'?'selected':''}>Diproses</option><option ${x.status==='Selesai'?'selected':''}>Selesai</option></select>${papanBtn}<textarea class="admin-response" maxlength="1200" placeholder="Tulis tanggapan untuk ${isLpr?'pelapor':'siswa'}...">${escapeHTML(x.response||'')}</textarea><button class="btn primary save-entry" type="button">Simpan tanggapan &amp; status</button><button class="btn danger delete-entry" type="button">${delLabel}</button></div></article>`;
 }).join(''):`<div class="empty">${emptyLabel}</div>`;
}

// Expand an individual Menfess card; clicking the backdrop closes it.
function closeMenfessCard(){
 const overlay=document.querySelector('.mf-card-overlay');
 if(!overlay||overlay.closing)return;
 overlay.closing=true;
 flyCard(overlay,true);
 overlay.classList.remove('open');
 document.body.classList.remove('mf-card-open');
 setTimeout(()=>overlay.remove(),300);
}
// Popout "tumbuh" dari kartu asal, dan kembali ke sana saat ditutup.
function flyCard(overlay,closing){
 const el=overlay.firstElementChild,from=overlay.source;
 if(!from?.isConnected||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const a=from.getBoundingClientRect(),b=el.getBoundingClientRect();
 const small={transform:`translate(${a.left+a.width/2-b.left-b.width/2}px,${a.top+a.height/2-b.top-b.height/2}px) scale(${a.width/b.width})`,opacity:.3};
 const full={transform:'none',opacity:1};
 el.animate(closing?[full,small]:[small,full],{duration:closing?300:420,easing:'cubic-bezier(.22,1,.36,1)',fill:'both'});
}
function openCard(e){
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
 expanded.setAttribute('aria-label','Detail pesan');
 expanded.setAttribute('tabindex','-1');
 overlay.appendChild(expanded);
 overlay.addEventListener('click',event=>{
  if(event.target===overlay)closeMenfessCard();
 });
 document.body.appendChild(overlay);
 document.body.classList.add('mf-card-open');
 overlay.source=card;
 requestAnimationFrame(()=>overlay.classList.add('open'));
 flyCard(overlay,false);
 expanded.focus({preventScroll:true});
}
['#postList','#papanList'].forEach(s=>$(s).addEventListener('click',openCard));
$('#papanList').addEventListener('keydown',e=>{if(e.key==='Enter')openCard(e)});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape' && !deleteDialogOpen && !document.querySelector('.mf-video-overlay') && document.querySelector('.mf-card-overlay'))closeMenfessCard();
});

$('#mfSearch').addEventListener('input',renderMenfess);$('#adminSearch').addEventListener('input',renderAdmin);['#adminStatusFilter','#adminCatFilter'].forEach(s=>$(s).addEventListener('change',renderAdmin));
$('#adminTypeTabs')?.addEventListener('click',e=>{
 const tab=e.target.closest('[data-type-filter]'); if(!tab)return;
 const next=tab.dataset.typeFilter||'all';
 if(next===adminTypeFilter)return;
 adminTypeFilter=next;
 document.querySelectorAll('#adminTypeTabs [data-type-filter]').forEach(btn=>{
  const active=btn.dataset.typeFilter===adminTypeFilter;
  btn.classList.toggle('active',active);
  btn.setAttribute('aria-selected',String(active));
 });
 const catSel=$('#adminCatFilter');
 if(catSel && catSel.value) catSel.value='';
 renderAdmin();
});
$('#adminList').addEventListener('click',async e=>{
 const card=e.target.closest('.entry'); if(!card)return;
 const id=card.dataset.docId;
 const isLpr=card.dataset.entryType==='laporan';
 if(e.target.closest('.save-entry')){
  const btn=e.target.closest('.save-entry');btn.disabled=true;
  try{
   const nextStatus=card.querySelector('.admin-status').value;
   const nextResponse=card.querySelector('.admin-response').value;
   await window.savaDB.updateAspirasi(id,nextStatus,nextResponse);
   const row=cloudAspirations.find(x=>(x.id||x.code)===id);
   if(row){row.status=nextStatus;row.response=nextResponse.trim();}
   renderAdmin();
   toast('Tanggapan dan status berhasil disimpan.');
   window.savaPush?.sendTicketNotification({code:row?.code||id,title:row?.title||(isLpr?'Laporan':'Aspirasi'),status:nextStatus,response:nextResponse.trim()}).catch(err=>console.warn('Push notification gagal dikirim:',err));
  }
  catch(err){toast('Gagal menyimpan. Periksa Firestore Rules dan koneksi.');btn.disabled=false;}
 }
 if(e.target.closest('.toggle-papan')){
  const btn=e.target.closest('.toggle-papan'),row=cloudAspirations.find(x=>(x.id||x.code)===id);
  if(!row || isLaporanItem(row)){toast('Laporan kejadian tidak dapat ditampilkan di papan publik.');return;}
  if(!row.papanId&&!await confirmDelete('papan',row))return;
  btn.disabled=true;
  try{row.papanId=await window.savaDB.togglePapan(row);renderAdmin();await renderPapan();}
  catch(err){toast('Gagal mengubah papan. Periksa Firestore Rules.');btn.disabled=false;}
 }
 if(e.target.closest('.delete-entry')){
  if(!await confirmDelete(isLpr?'laporan':'aspirasi'))return;
  const btn=e.target.closest('.delete-entry');btn.disabled=true;
  try{await window.savaDB.deleteAspirasi(id);cloudAspirations=cloudAspirations.filter(x=>(x.id||x.code)!==id);window.savaDB.syncPublicStats?.(cloudAspirations);refresh();toast((isLpr?'Laporan':'Aspirasi')+' berhasil dihapus dari Firestore.');}
  catch(err){toast('Gagal menghapus. Periksa Firestore Rules dan koneksi.');btn.disabled=false;}
 }
});
$('#exportBtn').addEventListener('click',()=>{
 const rows=getFilteredAdminItems();if(!rows.length){toast('Belum ada data untuk diekspor.');return}
 const cols=['type','code','date','category','name','title','message','status','response'];const csv=[cols.join(','),...rows.map(r=>cols.map(k=>'"'+String(r[k]??'').replace(/"/g,'""')+'"').join(','))].join('\n');
 const fname=adminTypeFilter==='laporan'?'savastalk-laporan.csv':adminTypeFilter==='aspirasi'?'savastalk-aspirasi.csv':'savastalk-aspirasi-laporan.csv';
 const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=fname;a.click();URL.revokeObjectURL(url);toast('File CSV berhasil disiapkan.');
});
$('#themeBtn').addEventListener('click',()=>{document.body.classList.toggle('dark');try { localStorage.setItem('sava_theme',document.body.classList.contains('dark')?'dark':'light'); } catch (_) {}$('#themeBtn').innerHTML=document.body.classList.contains('dark')?'<svg class="sava-icon theme-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>':'<svg class="sava-icon theme-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z"/></svg>'});
try { if(localStorage.getItem('sava_theme')==='dark'){document.body.classList.add('dark');$('#themeBtn').innerHTML='<svg class="sava-icon theme-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>'} } catch (_) {}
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
window.addEventListener('sava-aspirasi-loaded',e=>{aspirasiLoaded=true;cloudAspirations=e.detail;refresh();});
window.addEventListener('sava-stats-loaded',e=>{if(e.detail){publicStats={aspirasi:Number(e.detail.aspirasi)||0,laporan:Number(e.detail.laporan)||0};refresh();}});
window.addEventListener('sava-admin-logout',()=>{if(!aspirasiLoaded)return;aspirasiLoaded=false;cloudAspirations=[];refresh();window.savaDB?.loadPublicStats?.().then(s=>{if(s){publicStats=s;refresh();}}).catch(()=>{});});
if(window.cloudStatsCache){publicStats={aspirasi:Number(window.cloudStatsCache.aspirasi)||0,laporan:Number(window.cloudStatsCache.laporan)||0};}
$('#year').textContent=new Date().getFullYear();refresh();



(function(){
  document.body.classList.add('single-view');
  const pageIds=['home','fitur','aspirasi','laporan','lacak','menfess','osis','tutorial','keterangan','peraturan'];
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
  function parseHashTarget(raw){
    const cleaned=String(raw||'').replace(/^#/,'');
    const [pagePart,queryPart]=cleaned.split('?');
    const params=new URLSearchParams(queryPart||'');
    return {id:pagePart||'home',code:(params.get('code')||'').trim().toUpperCase()};
  }
  function openFromHash(){
    const {id,code}=parseHashTarget(location.hash);
    showPage(id,false);
    if(id==='lacak' && code){
      const input=$('#ticketInput');
      if(input){input.value=code;track();}
    }
  }
  window.addEventListener('hashchange',openFromHash);
  openFromHash();

  // Logo bersifat global: semua pengunjung melihat file yang sama dari repo GitHub.
  // Ganti path assets/logo.png pada HTML jika nama/lokasi file logonya berbeda.
})();




// Dashboard moderation: only shown inside the authenticated OSIS dashboard.
function renderAdminMenfess(){
 const list=document.getElementById('adminMenfessList');
 if(!list)return;
 const filter=document.getElementById('adminMenfessFilter')?.value||'all';
 const rows=cloudMenfess.map(x=>({...x,reportCount:laporan.filter(i=>i===x.id).length}));
 const items=filter==='reported'?rows.filter(x=>x.reportCount>0).sort((a,b)=>b.reportCount-a.reportCount):rows;
 list.innerHTML=items.length?items.map(x=>`<article class="entry" data-mf-id="${escapeHTML(x.id||'')}"><div class="entry-head"><b>${escapeHTML(x.name)} <span class="hint">→ Untuk: ${escapeHTML(x.to||'Umum')}</span></b><span class="status">${x.reportCount?`<svg class="sava-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2 21h20L12 3Z"/><path d="M12 9v5m0 3h.01"/></svg> ${x.reportCount} laporan`:'Menfess'}</span></div><p>${escapeHTML(x.message)}</p><div class="hint">${escapeHTML(new Date(x.date).toLocaleString('id-ID'))}</div><button type="button" class="btn danger delete-mf">Hapus menfess</button></article>`).join(''):`<div class="empty">${filter==='reported'?'Belum ada menfess yang dilaporkan.':'Belum ada menfess.'}</div>`;
}
document.getElementById('adminMenfessFilter')?.addEventListener('change',renderAdminMenfess);
let deleteDialogOpen=false;
function confirmDelete(kind,custom){
 if(deleteDialogOpen)return Promise.resolve(false);
 deleteDialogOpen=true;
 return new Promise(resolve=>{
  const previous=document.activeElement;
  const overlay=document.createElement('div');
  overlay.className='delete-overlay';
  overlay.innerHTML=`<div class="delete-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-title" aria-describedby="delete-desc"><div class="delete-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M9 6V4h6v2M6 6l1 14h10l1-14M10 10v6m4-6v6"/></svg></div><h2 id="delete-title">Hapus ${kind}?</h2><p id="delete-desc">Pesan ini akan dihapus secara permanen dan tidak dapat dikembalikan.</p><div class="delete-actions"><button type="button" class="delete-cancel">Batal</button><button type="button" class="delete-confirm">Ya, hapus</button></div></div>`;
  const cancel=overlay.querySelector('.delete-cancel'),ok=overlay.querySelector('.delete-confirm');
  if(kind==='lapor'){
   const s=overlay.querySelector('.delete-symbol');s.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2 21h20zM12 10v5m0 3h.01"/></svg>';
   overlay.querySelector('h2').textContent='Laporkan pesan?';
   overlay.querySelector('p').textContent='Pesan ini akan dilaporkan ke OSIS untuk diperiksa.';
   ok.textContent='Ya, laporkan';
  }else if(custom){
   overlay.querySelector('.delete-dialog').classList.add('publish-dialog');
   overlay.querySelector('.delete-symbol').innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 2 1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8L12 2Z"/></svg>'; 
   overlay.querySelector('h2').textContent='Tampilkan di papan?';
   const d=overlay.querySelector('p');d.textContent='Semua siswa bisa membacanya. Pastikan tidak ada nama orang.';
   const v=document.createElement('div');v.className='papan-reply';
   v.innerHTML=`<b>${escapeHTML(custom.title)}</b><p>${escapeHTML(custom.response||'Sudah ditindaklanjuti.')}</p>`;
   d.after(v);ok.textContent='Ya, tampilkan';
  }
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

// OSIS response notifications for watched tickets (real-time + FCM push)
const WATCH_KEY='sava_watched_tickets_v1';
const NOTIF_KEY='sava_notifications_v1';
let checkingNotifs=false;
const realtimeUnsubs=new Map();

function normalizeCode(code){return String(code||'').trim().toUpperCase();}
function getWatchedTickets(){return read(WATCH_KEY);}
function saveWatchedTickets(list){save(WATCH_KEY,list.slice(0,30));}
function getNotifications(){return read(NOTIF_KEY);}
function saveNotifications(list){save(NOTIF_KEY,list.slice(0,30));}
function isTicketWatched(code){
 const c=normalizeCode(code);
 return getWatchedTickets().some(t=>t.code===c);
}
async function registerTicketPushIfPermitted(code){
 const c=normalizeCode(code); if(!c)return;
 if(!('Notification' in window) || Notification.permission!=='granted')return;
 try{
  if(window.savaPush?.registerTicket) await window.savaPush.registerTicket(c);
  if(window.savaDB?.setAspirasiNotify) await window.savaDB.setAspirasiNotify(c,true);
 }catch(err){console.warn('Registrasi push tiket gagal:',err);}
}
function syncRealtimeSubscriptions(){
 if(!window.savaDB?.subscribeAspirasi)return;
 const watched=getWatchedTickets();
 const wanted=new Set(watched.map(t=>t.code));
 for(const [code,unsub] of realtimeUnsubs.entries()){
  if(!wanted.has(code)){try{unsub();}catch{} realtimeUnsubs.delete(code);}
 }
 watched.forEach(t=>{
  if(realtimeUnsubs.has(t.code))return;
  try{
   const unsub=window.savaDB.subscribeAspirasi(t.code,item=>{
    if(item) syncTicketUpdate(item,{notify:true});
   },err=>console.warn('Realtime ticket listener:',err));
   if(typeof unsub==='function') realtimeUnsubs.set(t.code,unsub);
  }catch{}
 });
}
function watchTicket(item){
 const c=normalizeCode(item?.code); if(!c)return;
 const list=getWatchedTickets();
 if(!list.some(t=>t.code===c)){
  list.unshift({
   code:c,
   title:item.title||'Aspirasi',
   lastStatus:item.status||'Baru',
   lastResponse:(item.response||'').trim(),
   addedAt:new Date().toISOString()
  });
  saveWatchedTickets(list);
 }
 renderNotifications();
 syncRealtimeSubscriptions();
 registerTicketPushIfPermitted(c);
}
function unwatchTicket(code){
 const c=normalizeCode(code);
 saveWatchedTickets(getWatchedTickets().filter(t=>t.code!==c));
 renderNotifications();
 syncRealtimeSubscriptions();
}
async function pushBrowserNotification(notif){
 if(!('Notification' in window) || Notification.permission!=='granted')return;
 const title=`Tanggapan OSIS · ${notif.code}`;
 const options={
  body:notif.response?`${notif.title}: ${notif.response}`:`Status "${notif.title}" diperbarui menjadi ${notif.status}.`,
  icon:'./assets/logo.png',
  badge:'./assets/logo.png',
  tag:`sava-${notif.code}`,
  renotify:true,
  vibrate:[200,100,200],
  data:{url:`./#lacak?code=${encodeURIComponent(notif.code)}`}
 };
 try{
  if('serviceWorker' in navigator){
   let reg=(await navigator.serviceWorker.getRegistration('./firebase-messaging-sw.js'))||(await navigator.serviceWorker.getRegistration());
   if(!reg) reg=await navigator.serviceWorker.register('./firebase-messaging-sw.js');
   const readyReg=await navigator.serviceWorker.ready.catch(()=>reg);
   const targetReg=readyReg||reg;
   if(targetReg?.showNotification){await targetReg.showNotification(title,options);return;}
  }
  const n=new Notification(title,options);
  n.onclick=()=>{window.focus();openTrackedTicket(notif.code);n.close();};
 }catch(err){console.warn('Gagal menampilkan notifikasi sistem:',err);}
}
function syncTicketUpdate(item,{notify=true}={}){
 const c=normalizeCode(item?.code); if(!c)return false;
 const watched=getWatchedTickets();
 const entry=watched.find(t=>t.code===c);
 if(!entry)return false;
 const nextResp=(item.response||'').trim();
 const nextStatus=item.status||'Baru';
 const hasNewResponse=Boolean(nextResp && nextResp!==(entry.lastResponse||''));
 const hasNewStatus=Boolean(nextStatus && nextStatus!==(entry.lastStatus||'Baru'));
 if(!hasNewResponse && !hasNewStatus)return false;
 entry.title=item.title||entry.title;
 entry.lastResponse=nextResp;
 entry.lastStatus=nextStatus;
 saveWatchedTickets(watched);
 if(!notify)return false;
 const notifs=getNotifications();
 const notif={
  id:`${c}-${Date.now()}`,
  code:c,
  title:entry.title,
  status:nextStatus,
  response:nextResp,
  createdAt:new Date().toISOString(),
  read:false
 };
 notifs.unshift(notif);
 saveNotifications(notifs);
 renderNotifications();
 toast(hasNewResponse?`OSIS menanggapi tiket ${c}!`:`Status tiket ${c} menjadi "${nextStatus}".`);
 pushBrowserNotification(notif);
 return true;
}
function openTrackedTicket(code){
 const c=normalizeCode(code); if(!c)return;
 document.querySelector('.navlinks [data-page-link="lacak"]')?.click();
 const input=$('#ticketInput');
 if(input){input.value=c;track();}
}
function renderNotifications(){
 const badge=$('#notifBadge'),listEl=$('#notifList'),readAllBtn=$('#notifReadAll'),clearAllBtn=$('#notifClearAll');
 const permBar=$('#notifPermBar'),summary=$('#notifWatchSummary');
 if(!badge || !listEl)return;
 const notifs=getNotifications(),watched=getWatchedTickets();
 const unread=notifs.filter(n=>!n.read).length;
 badge.hidden=unread===0;
 badge.textContent=unread>9?'9+':String(unread);
 if(readAllBtn) readAllBtn.hidden=unread===0;
 if(clearAllBtn) clearAllBtn.hidden=notifs.length===0;
 if(permBar) permBar.hidden=!('Notification' in window && Notification.permission==='default');
 if(summary) summary.textContent=`${watched.length} tiket dipantau`;
 listEl.innerHTML=notifs.length?notifs.map(n=>{
  const time=new Date(n.createdAt).toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  const msg=n.response?`Tanggapan: ${n.response}`:`Status diperbarui menjadi ${n.status}.`;
  return `<div class="notif-row"><button type="button" class="notif-item${n.read?'':' unread'}" data-notif-id="${escapeHTML(n.id)}" data-code="${escapeHTML(n.code)}"><div class="notif-item-top"><span>${escapeHTML(n.code)} · ${escapeHTML(n.status)}</span><span>${escapeHTML(time)}</span></div><div class="notif-item-title">${n.read?'':'<span class="notif-dot" aria-hidden="true"></span>'}<span>${escapeHTML(n.title)}</span></div><div class="notif-item-msg">${escapeHTML(msg)}</div></button><button type="button" class="notif-del" data-del-id="${escapeHTML(n.id)}" aria-label="Hapus notifikasi" title="Hapus notifikasi">×</button></div>`;
 }).join(''):'<div class="notif-empty">Belum ada notifikasi. Kirim aspirasi atau pantau kode tiket untuk mendapat kabar saat OSIS menanggapi.</div>';
}
async function checkWatchedTickets({manual=false}={}){
 const watched=getWatchedTickets();
 if(!watched.length){
  if(manual)toast('Belum ada tiket yang dipantau.');
  return;
 }
 if(!window.savaDB?.getAspirasiByCode){
  if(manual)toast('Menunggu koneksi database...');
  return;
 }
 if(checkingNotifs)return;
 checkingNotifs=true;
 try{
  const results=await Promise.allSettled(watched.map(t=>window.savaDB.getAspirasiByCode(t.code)));
  let updates=0;
  results.forEach(r=>{
   if(r.status==='fulfilled' && r.value && syncTicketUpdate(r.value,{notify:true})) updates++;
  });
  if(manual && updates===0) toast('Belum ada tanggapan baru dari OSIS.');
 }finally{
  checkingNotifs=false;
 }
}
function setNotifOpen(open){
 const pop=$('#notifPop'),btn=$('#notifBtn');
 if(!pop || !btn)return;
 pop.hidden=!open;
 btn.setAttribute('aria-expanded',String(open));
 if(open){setMenuOpen(false);renderNotifications();}
}
$('#notifBtn')?.addEventListener('click',e=>{
 e.stopPropagation();
 setNotifOpen($('#notifPop')?.hidden);
});
$('#notifReadAll')?.addEventListener('click',()=>{
 saveNotifications(getNotifications().map(n=>({...n,read:true})));
 renderNotifications();
});
$('#notifClearAll')?.addEventListener('click',()=>{
 saveNotifications([]);
 renderNotifications();
 toast('Semua notifikasi dihapus.');
});
$('#notifPermBtn')?.addEventListener('click',async()=>{
 if(!('Notification' in window))return;
 const perm=await Notification.requestPermission();
 renderNotifications();
 if(perm==='granted'){
  toast('Notifikasi browser & push diaktifkan.');
  getWatchedTickets().forEach(t=>registerTicketPushIfPermitted(t.code));
 }else if(perm==='denied'){
  toast('Izin notifikasi ditolak browser.');
 }
});
$('#notifRefreshBtn')?.addEventListener('click',()=>checkWatchedTickets({manual:true}));
$('#notifList')?.addEventListener('click',e=>{
 const delBtn=e.target.closest('.notif-del');
 if(delBtn){
  e.stopPropagation();
  const delId=delBtn.dataset.delId;
  saveNotifications(getNotifications().filter(n=>n.id!==delId));
  renderNotifications();
  return;
 }
 const item=e.target.closest('.notif-item'); if(!item)return;
 const id=item.dataset.notifId,code=item.dataset.code;
 saveNotifications(getNotifications().map(n=>n.id===id?{...n,read:true}:n));
 renderNotifications();
 setNotifOpen(false);
 openTrackedTicket(code);
});
document.addEventListener('click',e=>{
 if(!e.target.closest('.notif-wrap')) setNotifOpen(false);
});
document.addEventListener('keydown',e=>{
 if(e.key==='Escape' && !$('#notifPop')?.hidden){setNotifOpen(false);$('#notifBtn')?.focus();}
});
window.addEventListener('sava-db-ready',()=>{
 syncRealtimeSubscriptions();
 checkWatchedTickets();
 getWatchedTickets().forEach(t=>registerTicketPushIfPermitted(t.code));
});
window.addEventListener('sava-aspirasi-loaded',()=>checkWatchedTickets());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkWatchedTickets();});
renderNotifications();
syncRealtimeSubscriptions();
setTimeout(()=>checkWatchedTickets(),1500);
setInterval(()=>checkWatchedTickets(),45000);


// textarea satu baris: tolak Enter dan baris baru dari tempelan
document.querySelectorAll('textarea.one-line').forEach(el=>{
  el.addEventListener('keydown',e=>{if(e.key==='Enter')e.preventDefault()});
  el.addEventListener('input',()=>{if(/[\r\n]/.test(el.value))el.value=el.value.replace(/[\r\n]+/g,' ')});
});

window.addEventListener('sava-laporan-loaded',e=>{laporan=e.detail;renderAdminMenfess();});
document.addEventListener('click',async e=>{
  const btn=e.target.closest('.lapor'); if(!btn)return;
  const id=btn.dataset.id, sudah=read('sudah_lapor'), list=Array.isArray(sudah)?sudah:[];
  if(list.includes(id)){toast('Pesan ini sudah kamu laporkan.');return;}
  if(!await confirmDelete('lapor'))return;
  btn.disabled=true;
  try{await window.savaDB.addLaporan(id);save('sudah_lapor',[...list,id]);toast('Laporan terkirim.');}
  catch{toast('Gagal melapor. Coba lagi.');btn.disabled=false;}
});
async function renderPapan(){
  try{
    const rows=await window.savaDB.loadPapan();
    $('#papanList').innerHTML=rows.length?rows.map(x=>`<article class="post papan-card" tabindex="0"><div class="post-top"><span class="papan-done">✓ Selesai</span><span>${escapeHTML(x.kategori)}</span></div><h3>${escapeHTML(x.judul)}</h3><div class="papan-reply"><b>Tanggapan OSIS</b><p>${escapeHTML(x.tanggapan||'Sudah ditindaklanjuti.')}</p></div></article>`).join(''):'<div class="empty">Belum ada.</div>';
  }catch(err){console.warn('Papan belum bisa dibaca:',err);}
}
if(window.savaDB)renderPapan(); else window.addEventListener('sava-db-ready',renderPapan,{once:true});

// Daftar Tiket Saya di halaman Lacak Pesan
function renderMyTickets(){
 const box=$('#myTickets'); if(!box)return;
 const list=getWatchedTickets();
 if(!list.length){box.hidden=true;box.innerHTML='';return;}
 box.hidden=false;
 box.innerHTML=`<div class="my-tickets-head"><b>Tiket Saya di Perangkat Ini</b><span>${list.length} tiket</span></div><div class="my-tickets-list">${list.map(t=>{
  const st=t.lastStatus||'Baru';
  const cls=st==='Selesai'?'status done':'status';
  return `<div class="my-ticket-row"><button type="button" class="my-ticket-btn" data-code="${escapeHTML(t.code)}"><div class="my-ticket-top"><span class="my-ticket-code">${escapeHTML(t.code)}</span><span class="${cls}">${escapeHTML(st)}</span></div><div class="my-ticket-title">${escapeHTML(t.title||'Aspirasi')}</div></button><button type="button" class="my-ticket-del" data-del-code="${escapeHTML(t.code)}" aria-label="Hapus tiket ${escapeHTML(t.code)}" title="Hapus dari daftar">×</button></div>`;
 }).join('')}</div>`;
}
$('#myTickets')?.addEventListener('click',e=>{
 const del=e.target.closest('.my-ticket-del');
 if(del){
  e.stopPropagation();
  unwatchTicket(del.dataset.delCode);
  renderMyTickets();
  toast('Tiket dihapus dari daftar perangkat ini.');
  return;
 }
 const btn=e.target.closest('.my-ticket-btn'); if(!btn)return;
 const input=$('#ticketInput');
 if(input){input.value=btn.dataset.code;track();}
});
renderMyTickets();

// Share Menfess sebagai gambar PNG (desain kartu pos estetik 1080x1350)
function wrapCanvasText(ctx,text,maxWidth){
 const lines=[];
 String(text||'').split('\n').forEach(para=>{
  const words=para.split(/\s+/).filter(Boolean);
  if(!words.length){lines.push('');return;}
  let line='';
  const pushWord=w=>{
   if(ctx.measureText(w).width<=maxWidth){
    const test=line?line+' '+w:w;
    if(ctx.measureText(test).width>maxWidth && line){lines.push(line);line=w;}
    else line=test;
    return;
   }
   // Pecah kata super panjang supaya tidak keluar dari kartu
   if(line){lines.push(line);line='';}
   let chunk='';
   for(const ch of w){
    if(ctx.measureText(chunk+ch).width>maxWidth && chunk){lines.push(chunk);chunk=ch;}
    else chunk+=ch;
   }
   line=chunk;
  };
  words.forEach(pushWord);
  if(line)lines.push(line);
 });
 return lines;
}
let cachedPaperPattern=null;
function getPaperGrainCanvas(){
 if(cachedPaperPattern) return cachedPaperPattern;
 const tile=document.createElement('canvas');
 tile.width=240; tile.height=240;
 const t=tile.getContext('2d');
 t.fillStyle='#f4efe6';
 t.fillRect(0,0,240,240);
 let seed=1412026;
 const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<2400;i++){
  const gx=rand()*240,gy=rand()*240;
  const dark=rand()>0.45;
  t.fillStyle=dark?`rgba(40,34,24,${(0.015+rand()*0.025).toFixed(3)})`:`rgba(255,252,245,${(0.04+rand()*0.06).toFixed(3)})`;
  t.fillRect(gx,gy,1.2+rand()*1.4,1.2+rand()*0.8);
 }
 // Faint horizontal paper fibers
 t.strokeStyle='rgba(70,62,48,0.025)';
 t.lineWidth=1;
 for(let i=0;i<28;i++){
  const fy=rand()*240,fx=rand()*240,flen=8+rand()*26;
  t.beginPath(); t.moveTo(fx,fy); t.lineTo(fx+flen,fy+(rand()-0.5)*1.5); t.stroke();
 }
 cachedPaperPattern=tile;
 return tile;
}
function drawTrackedText(ctx,text,x,y,spacing=2,align='left'){
 const str=String(text||'');
 if(!spacing){ctx.textAlign=align;ctx.fillText(str,x,y);return;}
 const chars=[...str];
 let total=0;
 chars.forEach((ch,i)=>{total+=ctx.measureText(ch).width+(i<chars.length-1?spacing:0);});
 let cx=align==='right'?x-total:align==='center'?x-total/2:x;
 const prevAlign=ctx.textAlign;
 ctx.textAlign='left';
 chars.forEach((ch,i)=>{
  ctx.fillText(ch,cx,y);
  cx+=ctx.measureText(ch).width+spacing;
 });
 ctx.textAlign=prevAlign;
}
function formatEditorialDate(rawDate){
 const s=String(rawDate||'').trim();
 if(!s) return new Date().toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'}).toUpperCase();
 const parts=s.split('/');
 if(parts.length===3){
  const months=['JAN','FEB','MAR','APR','MEI','JUN','JUL','AGU','SEP','OKT','NOV','DES'];
  const d=Number(parts[0]),m=Number(parts[1]),y=parts[2];
  if(d>=1&&d<=31&&m>=1&&m<=12&&y.length===4) return `${String(d).padStart(2,'0')} ${months[m-1]} ${y}`;
 }
 return s.toUpperCase();
}
function drawSavaMonogram(ctx,x,y,size){
 ctx.save();
 ctx.fillStyle='#0c5c40';
 ctx.fillRect(x,y,size,size);
 ctx.fillStyle='#f4efe6';
 ctx.font=`800 ${Math.round(size*0.54)}px Manrope, sans-serif`;
 ctx.textAlign='center'; ctx.textBaseline='middle';
 ctx.fillText('S',x+size/2,y+size/2+1);
 ctx.restore();
}
function drawMinimalVinyl(ctx,cx,cy,r,angle=0){
 ctx.save();
 ctx.translate(cx,cy);
 ctx.fillStyle='#242c27';
 ctx.beginPath(); ctx.arc(0,0,r,0,Math.PI*2); ctx.fill();
 ctx.strokeStyle='rgba(244,239,230,0.09)';
 ctx.lineWidth=1.2;
 [0.84,0.72,0.60,0.48].forEach(ratio=>{
  ctx.beginPath(); ctx.arc(0,0,r*ratio,0,Math.PI*2); ctx.stroke();
 });
 ctx.rotate(angle);
 ctx.strokeStyle='rgba(127,196,163,0.48)';
 ctx.lineWidth=2;
 ctx.beginPath(); ctx.moveTo(0,-r*0.42); ctx.lineTo(0,-r*0.86); ctx.stroke();
 ctx.fillStyle='#0c5c40';
 ctx.beginPath(); ctx.arc(0,0,r*0.30,0,Math.PI*2); ctx.fill();
 ctx.fillStyle='#161e1a';
 ctx.beginPath(); ctx.arc(0,0,r*0.09,0,Math.PI*2); ctx.fill();
 ctx.restore();
}
function fitTextLine(ctx,text,maxWidth){
 const raw=String(text||'');
 if(ctx.measureText(raw).width<=maxWidth)return raw;
 let out=raw;
 while(out.length>1 && ctx.measureText(out+'…').width>maxWidth) out=out.slice(0,-1);
 return out.trimEnd()+'…';
}
function loadCanvasImage(src,{crossOrigin=false,timeout=2500}={}){
 return new Promise(resolve=>{
  if(!src)return resolve(null);
  const img=new Image();
  if(crossOrigin) img.crossOrigin='anonymous';
  const timer=setTimeout(()=>{img.src='';resolve(null);},timeout);
  img.onload=()=>{clearTimeout(timer);resolve(img);};
  img.onerror=()=>{clearTimeout(timer);resolve(null);};
  img.src=src;
 });
}
async function fetchSpotifyMeta(spotifyUrl){
 if(!spotifyUrl)return null;
 const fallback={title:'Lagu Pilihan Spotify',artist:'Putar di halaman Menfess Savastalk',coverImg:null};
 try{
  const parsed=spotifyTrackUrl(spotifyUrl);
  const canonicalUrl=parsed?`https://open.spotify.com/track/${encodeURIComponent(parsed.id)}`:spotifyUrl;
  const ctrl=new AbortController();
  const timer=setTimeout(()=>ctrl.abort(),2500);
  const res=await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(canonicalUrl)}`,{signal:ctrl.signal});
  clearTimeout(timer);
  if(!res.ok)return fallback;
  const data=await res.json();
  const title=(data.title||'').trim();
  const author=(data.author_name||'Tautan Spotify').trim();
  const coverImg=data.thumbnail_url?await loadCanvasImage(data.thumbnail_url,{crossOrigin:true,timeout:2400}):null;
  return title?{title,artist:author,coverImg}:fallback;
 }catch{
  return fallback;
 }
}
const MF_VIDEO_DURATION_MS=5500;
const MF_CARD_W=1080,MF_CARD_H=1350;
function drawEditorialSpotifyDynamic(ctx,layout,timeSec=0,progress=0.42){
 const {hasCover,vinylCx,vinylCy,vinylR,barX,barY,barW,eqX,eqCy,eqCount,eqBarW,eqGap,eqMaxH}=layout;
 // Clear only dynamic regions inside the matte ink player strip
 ctx.save();
 // 1. Subtle rotating vinyl if no album cover image loaded
 if(!hasCover){
  ctx.fillStyle='#161e1a';
  ctx.beginPath(); ctx.arc(vinylCx,vinylCy,vinylR+3,0,Math.PI*2); ctx.fill();
  drawMinimalVinyl(ctx,vinylCx,vinylCy,vinylR,timeSec*1.15);
 }
 // 2. Progress bar
 const barH=4;
 const clamped=Math.max(0.06,Math.min(0.98,progress));
 ctx.fillStyle='#161e1a';
 ctx.fillRect(barX-6,barY-9,barW+12,22);
 ctx.fillStyle='rgba(244,239,230,0.20)';
 ctx.beginPath(); ctx.roundRect(barX,barY,barW,barH,2); ctx.fill();
 const fillW=Math.max(barH,barW*clamped);
 ctx.fillStyle='#7ec4a2';
 ctx.beginPath(); ctx.roundRect(barX,barY,fillW,barH,2); ctx.fill();
 ctx.beginPath(); ctx.arc(barX+fillW,barY+barH/2,5.5,0,Math.PI*2); ctx.fill();

 // 3. Organic multi-band equalizer (visual only, no audio)
 const eqTotalW=eqCount*eqBarW+(eqCount-1)*eqGap;
 ctx.fillStyle='#161e1a';
 ctx.fillRect(eqX-4,eqCy-eqMaxH/2-8,eqTotalW+8,eqMaxH+16);

 const beat=Math.pow(0.5+0.5*Math.sin(timeSec*Math.PI*2*1.92),2.1);
 for(let i=0;i<eqCount;i++){
  const norm=i/(eqCount-1);
  const envelope=0.52+0.48*Math.sin(norm*Math.PI);
  const w1=0.5+0.5*Math.sin(timeSec*(4.2+i*0.37)+i*1.15);
  const w2=0.5+0.5*Math.cos(timeSec*(6.8-i*0.21)+i*0.72);
  const w3=0.5+0.5*Math.sin(timeSec*2.3+i*2.1);
  const energy=(0.45*w1+0.32*w2+0.23*w3)*0.78+beat*0.34*envelope;
  const amp=Math.max(0.14,Math.min(1,energy*envelope+0.12));
  const bh=Math.round(10+amp*(eqMaxH-10));
  const bx=eqX+i*(eqBarW+eqGap);
  const by=Math.round(eqCy-bh/2);
  ctx.fillStyle=amp>0.68?'#9ae0be':'#70b694';
  ctx.beginPath(); ctx.roundRect(bx,by,eqBarW,bh,eqBarW/2); ctx.fill();
 }
 ctx.restore();
}
async function prepareMenfessScene({name,to,msg,date,spotifyUrl}){
 if(document.fonts?.ready){
  try{await Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,800))]);}catch{}
 }
 const [trackMeta,logoImg]=await Promise.all([
  spotifyUrl?fetchSpotifyMeta(spotifyUrl):Promise.resolve(null),
  loadCanvasImage('./assets/logo.png',{timeout:2500}).then(img=>img||loadCanvasImage('./logo.png',{timeout:2000}))
 ]);
 const W=MF_CARD_W,H=MF_CARD_H;
 const staticCanvas=document.createElement('canvas');
 staticCanvas.width=W; staticCanvas.height=H;
 const ctx=staticCanvas.getContext('2d');

 // 1. Warm archival paper base with subtle fiber grain (no orbs, no dot grid, no sparkles)
 const pat=ctx.createPattern(getPaperGrainCanvas(),'repeat');
 ctx.fillStyle=pat||'#f4efe6';
 ctx.fillRect(0,0,W,H);

 // Clean outer editorial hairline border
 const fx=44,fy=44,fw=W-88,fh=H-88;
 ctx.strokeStyle='#19241e';
 ctx.lineWidth=2.2;
 ctx.strokeRect(fx,fy,fw,fh);
 // Very subtle inner rule
 ctx.strokeStyle='rgba(25,36,30,0.14)';
 ctx.lineWidth=1;
 ctx.strokeRect(fx+9,fy+9,fw-18,fh-18);

 const px=84,cw=W-px*2; // content width = 912

 // 2. Editorial Masthead
 const mastY=84;
 const logoSize=62;
 ctx.save();
 ctx.fillStyle='#ffffff';
 ctx.fillRect(px,mastY,logoSize,logoSize);
 if(logoImg){
  const ratio=Math.min((logoSize-4)/logoImg.width,(logoSize-4)/logoImg.height);
  const dw=logoImg.width*ratio,dh=logoImg.height*ratio;
  ctx.drawImage(logoImg,px+(logoSize-dw)/2,mastY+(logoSize-dh)/2,dw,dh);
 }else{
  drawSavaMonogram(ctx,px,mastY,logoSize);
 }
 ctx.strokeStyle='#c9c0ae';
 ctx.lineWidth=1.4;
 ctx.strokeRect(px,mastY,logoSize,logoSize);
 ctx.restore();

 ctx.textBaseline='alphabetic';
 ctx.fillStyle='#16211b';
 ctx.font='800 30px Manrope, sans-serif';
 drawTrackedText(ctx,'SAVASTALK',px+80,mastY+29,2.2,'left');
 ctx.fillStyle='#5c584e';
 ctx.font='600 17px "DM Sans", sans-serif';
 drawTrackedText(ctx,'SMPN 141 JAKARTA',px+80,mastY+55,1.4,'left');

 const dateStr=formatEditorialDate(date);
 ctx.fillStyle='#0c5c40';
 ctx.font='800 17px "DM Sans", sans-serif';
 drawTrackedText(ctx,'MENFESS',px+cw,mastY+27,2.2,'right');
 ctx.fillStyle='#5c584e';
 ctx.font='600 19px "DM Sans", sans-serif';
 drawTrackedText(ctx,dateStr,px+cw,mastY+55,1.0,'right');

 // Double newspaper rule below masthead
 ctx.fillStyle='#19241e';
 ctx.fillRect(px,168,cw,2.6);
 ctx.fillStyle='#19241e';
 ctx.fillRect(px,175,cw,1.2);

 // 3. Recipient block
 ctx.fillStyle='#5c584e';
 ctx.font='700 18px "DM Sans", sans-serif';
 drawTrackedText(ctx,'KEPADA',px,220,2.2,'left');
 ctx.fillStyle='#16211b';
 ctx.font='800 46px Manrope, sans-serif';
 ctx.textAlign='left';
 ctx.fillText(fitTextLine(ctx,to||'Umum',cw-205),px,274);

 // Minimalist index tag on right (flat square marker + Savatsa label)
 ctx.fillStyle='#0c5c40';
 ctx.fillRect(px+cw-160,225,10,10);
 ctx.font='700 16px "DM Sans", sans-serif';
 drawTrackedText(ctx,'SAVATSA 141',px+cw,236,1.2,'right');
 ctx.fillStyle='#5c584e';
 ctx.font='500 16px "DM Sans", sans-serif';
 drawTrackedText(ctx,'ARSIP PESAN',px+cw,262,1.0,'right');

 // Hairline divider under recipient
 ctx.fillStyle='#c9c0ad';
 ctx.fillRect(px,304,cw,1.4);

 // 4. Footer coordinates
 const footerRuleY=1156;
 const spotifyLayout=trackMeta?{
  sx:px,sy:950,sw:cw,sh:174,
  hasCover:Boolean(trackMeta.coverImg),
  vinylCx:px+86,vinylCy:950+87,vinylR:58,
  barX:px+176,barY:950+134,barW:cw-176-250,
  eqX:px+cw-220,eqCy:950+87,eqCount:14,eqBarW:7,eqGap:8,eqMaxH:74
 }:null;

 // 5. Message showcase — directly on archival cream paper, pure editorial typography
 const msgTop=334;
 const msgBottom=spotifyLayout?spotifyLayout.sy-36:footerRuleY-36;
 const zoneH=msgBottom-msgTop;
 const cleanMsg=String(msg||'').trim();
 const len=cleanMsg.length;

 // Subtle left ink rule (editorial pull-quote style)
 const useQuoteBar=len>80;
 const textPadLeft=useQuoteBar?34:0;
 const maxMsgW=cw-textPadLeft-20;
 const fontFamily='Georgia, "Times New Roman", serif';

 let fontSize=len<=28?76:len<=60?62:len<=110?50:len<=175?43:37;
 let lineHeight=Math.round(fontSize*1.32);
 ctx.font=`400 ${fontSize}px ${fontFamily}`;
 let lines=wrapCanvasText(ctx,cleanMsg,maxMsgW);
 const maxInnerH=zoneH-128;
 while(fontSize>28 && (lines.length*lineHeight>maxInnerH || lines.length>11)){
  fontSize-=3;
  lineHeight=Math.round(fontSize*1.32);
  ctx.font=`400 ${fontSize}px ${fontFamily}`;
  lines=wrapCanvasText(ctx,cleanMsg,maxMsgW);
 }
 lines=lines.slice(0,12);

 const totalTextH=lines.length*lineHeight;
 const blockTopY=msgTop+(zoneH-totalTextH)/2+16;

 // Oversized muted serif opening quote positioned calmly above the text
 ctx.save();
 ctx.fillStyle='#d1c7b3';
 ctx.font='400 156px Georgia, serif';
 ctx.textAlign='left'; ctx.textBaseline='alphabetic';
 ctx.fillText('“',px-6,Math.max(msgTop+92,blockTopY-10));
 ctx.restore();

 if(useQuoteBar){
  ctx.fillStyle='#0c5c40';
  ctx.fillRect(px,blockTopY-8,4.5,totalTextH+16);
 }

 ctx.fillStyle='#16211b';
 ctx.font=`400 ${fontSize}px ${fontFamily}`;
 ctx.textAlign='left'; ctx.textBaseline='middle';
 lines.forEach((line,i)=>{
  ctx.fillText(line,px+textPadLeft,blockTopY+i*lineHeight+lineHeight/2);
 });

 // Restrained short green rule beneath short notes
 if(lines.length<=3){
  ctx.fillStyle='#0c5c40';
  ctx.fillRect(px+textPadLeft,Math.min(msgBottom-22,blockTopY+totalTextH+28),68,3.5);
 }

 // 6. Static matte ink Spotify strip (when Spotify link present)
 if(spotifyLayout){
  const {sx,sy,sw,sh}=spotifyLayout;
  ctx.save();
  ctx.fillStyle='#161e1a';
  ctx.beginPath(); ctx.roundRect(sx,sy,sw,sh,8); ctx.fill();
  ctx.strokeStyle='#2b3630';
  ctx.lineWidth=1.4;
  ctx.strokeRect(sx+0.7,sy+0.7,sw-1.4,sh-1.4);

  // Album cover square (or vinyl base drawn by dynamic pass)
  const artX=sx+24,artY=sy+23,artS=128;
  if(trackMeta.coverImg){
   ctx.save();
   ctx.beginPath(); ctx.roundRect(artX,artY,artS,artS,4); ctx.clip();
   ctx.drawImage(trackMeta.coverImg,artX,artY,artS,artS);
   ctx.restore();
   ctx.strokeStyle='rgba(244,239,230,0.24)';
   ctx.lineWidth=1.2;
   ctx.strokeRect(artX,artY,artS,artS);
  }else{
   drawMinimalVinyl(ctx,spotifyLayout.vinylCx,spotifyLayout.vinylCy,spotifyLayout.vinylR,0);
  }

  // Track metadata
  const tx=sx+176;
  const maxTrackW=sw-176-250;
  ctx.textAlign='left'; ctx.textBaseline='alphabetic';
  ctx.fillStyle='#7ec4a2';
  ctx.beginPath(); ctx.arc(tx+5,sy+42,4.5,0,Math.PI*2); ctx.fill();
  ctx.font='700 15px "DM Sans", sans-serif';
  drawTrackedText(ctx,'SPOTIFY  ·  LAGU PILIHAN',tx+18,sy+47,1.4,'left');

  ctx.fillStyle='#f4efe6';
  ctx.font='800 32px Manrope, sans-serif';
  ctx.fillText(fitTextLine(ctx,trackMeta.title,maxTrackW),tx,sy+86);

  ctx.fillStyle='#b6beb8';
  ctx.font='500 21px "DM Sans", sans-serif';
  ctx.fillText(fitTextLine(ctx,trackMeta.artist,maxTrackW),tx,sy+116);
  ctx.restore();
 }

 // 7. Clean editorial footer
 ctx.fillStyle='#19241e';
 ctx.fillRect(px,footerRuleY,cw,2.2);

 const sender=String(name||'Anonim').trim()||'Anonim';
 const initial=(sender[0]||'A').toUpperCase();
 ctx.save();
 ctx.fillStyle='#0c5c40';
 ctx.fillRect(px,footerRuleY+24,58,58);
 ctx.fillStyle='#f4efe6';
 ctx.font='800 29px Manrope, sans-serif';
 ctx.textAlign='center'; ctx.textBaseline='middle';
 ctx.fillText(initial,px+29,footerRuleY+54);
 ctx.restore();

 ctx.textAlign='left'; ctx.textBaseline='alphabetic';
 ctx.fillStyle='#5c584e';
 ctx.font='700 16px "DM Sans", sans-serif';
 drawTrackedText(ctx,'DARI',px+76,footerRuleY+44,2,'left');
 ctx.fillStyle='#16211b';
 ctx.font='800 31px Manrope, sans-serif';
 ctx.fillText(fitTextLine(ctx,sender,cw-470),px+76,footerRuleY+78);

 ctx.fillStyle='#0c5c40';
 ctx.font='700 16px "DM Sans", sans-serif';
 drawTrackedText(ctx,'SUARA SISWA, AKSI BERSAMA',px+cw,footerRuleY+46,1.4,'right');
 ctx.fillStyle='#5c584e';
 ctx.font='500 17px "DM Sans", sans-serif';
 drawTrackedText(ctx,'SAVATSA  ·  SMPN 141 JAKARTA',px+cw,footerRuleY+76,1.0,'right');

 return {staticCanvas,spotifyLayout};
}
async function buildMenfessCanvas(payload){
 const {staticCanvas,spotifyLayout}=await prepareMenfessScene(payload);
 const c=document.createElement('canvas');
 c.width=MF_CARD_W; c.height=MF_CARD_H;
 const ctx=c.getContext('2d');
 ctx.drawImage(staticCanvas,0,0);
 if(spotifyLayout) drawEditorialSpotifyDynamic(ctx,spotifyLayout,1.4,0.42);
 return c;
}
async function shareMenfessAsImage(payload){
 const c=await buildMenfessCanvas(payload);
 const blob=await new Promise(res=>c.toBlob(res,'image/png'));
 if(!blob) throw new Error('Gagal membuat gambar.');
 const file=new File([blob],'savastalk-menfess.png',{type:'image/png'});
 if(navigator.canShare && navigator.canShare({files:[file]})){
  try{await navigator.share({files:[file],title:'Menfess Savastalk'}); return;}
  catch(err){if(err.name==='AbortError')return;}
 }
 const url=URL.createObjectURL(blob);
 const a=document.createElement('a');
 a.href=url; a.download='savastalk-menfess.png';
 document.body.appendChild(a); a.click(); a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
 toast('Gambar menfess disimpan!');
}
function pickVideoMimeType(){
 if(typeof MediaRecorder==='undefined' || typeof MediaRecorder.isTypeSupported!=='function') return '';
 const candidates=[
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4;codecs=avc1',
  'video/mp4',
  'video/webm;codecs=vp9',
  'video/webm;codecs=vp8',
  'video/webm'
 ];
 return candidates.find(t=>MediaRecorder.isTypeSupported(t))||'';
}
async function openMenfessVideoModal(payload){
 if(document.querySelector('.mf-video-overlay')) return;
 const canRecord=typeof HTMLCanvasElement.prototype.captureStream==='function' && typeof MediaRecorder!=='undefined';
 if(!canRecord){
  toast('Browser belum mendukung rekam video. Menyimpan sebagai gambar...');
  await shareMenfessAsImage(payload);
  return;
 }
 const mimeType=pickVideoMimeType();
 const previous=document.activeElement;
 const overlay=document.createElement('div');
 overlay.className='mf-video-overlay';
 overlay.setAttribute('role','presentation');
 overlay.innerHTML=`<div class="mf-video-dialog" role="dialog" aria-modal="true" aria-labelledby="mfVideoTitle" tabindex="-1">
  <div class="mf-video-head">
   <div>
    <h3 id="mfVideoTitle">Menyiapkan Video Menfess</h3>
    <p class="mf-video-sub">Tanpa suara · Equalizer bergerak</p>
   </div>
   <button type="button" class="mf-video-close" aria-label="Tutup">×</button>
  </div>
  <div class="mf-video-stage">
   <canvas class="mf-video-canvas" width="${MF_CARD_W}" height="${MF_CARD_H}"></canvas>
   <video class="mf-video-player" controls autoplay loop muted playsinline hidden></video>
   <div class="mf-video-loading">Memuat desain &amp; sampul lagu...</div>
  </div>
  <div class="mf-video-progress-wrap">
   <div class="mf-video-progress-bar"><span class="mf-video-progress-fill"></span></div>
   <span class="mf-video-status">Menyiapkan kanvas...</span>
  </div>
  <div class="mf-video-actions">
   <button type="button" class="btn outline mf-video-cancel">Batal</button>
   <button type="button" class="btn primary mf-video-share" hidden>Simpan / Bagikan</button>
   <a class="btn secondary mf-video-download" hidden download>Unduh Video</a>
  </div>
 </div>`;
 document.body.appendChild(overlay);
 document.body.classList.add('mf-video-open');

 const dialog=overlay.querySelector('.mf-video-dialog');
 const titleEl=overlay.querySelector('#mfVideoTitle');
 const subEl=overlay.querySelector('.mf-video-sub');
 const canvas=overlay.querySelector('.mf-video-canvas');
 const videoEl=overlay.querySelector('.mf-video-player');
 const loadingEl=overlay.querySelector('.mf-video-loading');
 const progressFill=overlay.querySelector('.mf-video-progress-fill');
 const statusEl=overlay.querySelector('.mf-video-status');
 const cancelBtn=overlay.querySelector('.mf-video-cancel');
 const shareBtn=overlay.querySelector('.mf-video-share');
 const dlLink=overlay.querySelector('.mf-video-download');
 const closeBtn=overlay.querySelector('.mf-video-close');

 let closed=false,rafId=0,recorder=null,stream=null,videoUrl='',recordedFile=null;
 const cleanup=()=>{
  if(closed) return;
  closed=true;
  if(rafId) cancelAnimationFrame(rafId);
  try{if(recorder && recorder.state!=='inactive') recorder.stop();}catch{}
  try{stream?.getTracks().forEach(t=>t.stop());}catch{}
  if(videoUrl){URL.revokeObjectURL(videoUrl);videoUrl='';}
  document.removeEventListener('keydown',onKey);
  overlay.classList.remove('open');
  setTimeout(()=>{overlay.remove();document.body.classList.remove('mf-video-open');previous?.focus?.({preventScroll:true});},180);
 };
 const onKey=e=>{
  if(e.key==='Escape'){e.preventDefault();cleanup();}
 };
 document.addEventListener('keydown',onKey);
 closeBtn.addEventListener('click',cleanup);
 cancelBtn.addEventListener('click',cleanup);
 overlay.addEventListener('click',e=>{if(e.target===overlay)cleanup();});
 requestAnimationFrame(()=>overlay.classList.add('open'));
 dialog.focus({preventScroll:true});

 try{
  const {staticCanvas,spotifyLayout}=await prepareMenfessScene(payload);
  if(closed) return;
  loadingEl.hidden=true;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(staticCanvas,0,0);
  if(spotifyLayout) drawEditorialSpotifyDynamic(ctx,spotifyLayout,0,0.16);

  stream=canvas.captureStream(30);
  const recOpts={videoBitsPerSecond:3000000};
  if(mimeType) recOpts.mimeType=mimeType;
  recorder=new MediaRecorder(stream,recOpts);
  const chunks=[];
  recorder.ondataavailable=e=>{if(e.data && e.data.size>0) chunks.push(e.data);};

  const donePromise=new Promise((resolve,reject)=>{
   recorder.onerror=e=>reject(e.error||new Error('Gagal merekam video.'));
   recorder.onstop=()=>resolve();
  });

  const startMs=performance.now();
  statusEl.textContent='Merekam equalizer... 0%';
  recorder.start(100);

  const tick=now=>{
   if(closed) return;
   const elapsed=now-startMs;
   const pct=Math.min(1,elapsed/MF_VIDEO_DURATION_MS);
   ctx.drawImage(staticCanvas,0,0);
   if(spotifyLayout){
    drawEditorialSpotifyDynamic(ctx,spotifyLayout,elapsed/1000,0.16+pct*0.72);
   }
   progressFill.style.width=`${Math.round(pct*100)}%`;
   statusEl.textContent=`Merekam equalizer... ${Math.round(pct*100)}%`;
   if(elapsed<MF_VIDEO_DURATION_MS){
    rafId=requestAnimationFrame(tick);
   }else{
    try{if(recorder && recorder.state!=='inactive') recorder.stop();}catch{}
    try{stream?.getTracks().forEach(t=>t.stop());}catch{}
   }
  };
  rafId=requestAnimationFrame(tick);
  await donePromise;
  if(closed) return;

  const actualType=recorder.mimeType||mimeType||'video/webm';
  const ext=actualType.includes('mp4')?'mp4':'webm';
  const blob=new Blob(chunks,{type:actualType});
  if(!blob.size) throw new Error('Video kosong.');
  const filename=`savastalk-menfess.${ext}`;
  recordedFile=new File([blob],filename,{type:actualType});
  videoUrl=URL.createObjectURL(blob);

  canvas.hidden=true;
  videoEl.src=videoUrl;
  videoEl.hidden=false;
  videoEl.play().catch(()=>{});
  progressFill.style.width='100%';
  titleEl.textContent='Video Menfess Siap!';
  subEl.textContent=`Format ${ext.toUpperCase()} · 5,5 detik · Tanpa suara`;
  const canNativeShare=Boolean(navigator.canShare && navigator.canShare({files:[recordedFile]}));
  statusEl.textContent=canNativeShare?'Ketuk Simpan / Bagikan atau Unduh Video.':'Ketuk Unduh Video untuk menyimpan.';
  if(canNativeShare){
   shareBtn.hidden=false;
   shareBtn.onclick=async()=>{
    try{await navigator.share({files:[recordedFile],title:'Menfess Savastalk'});}
    catch(err){if(err.name!=='AbortError') toast('Gagal membagikan, gunakan tombol Unduh Video.');}
   };
  }
  dlLink.onclick=()=>toast('Video menfess diunduh!');
  toast('Video menfess siap disimpan!');
 }catch(err){
  if(closed) return;
  console.warn('Ekspor video gagal:',err);
  cleanup();
  toast('Gagal membuat video, menyimpan sebagai gambar...');
  try{await shareMenfessAsImage(payload);}catch{toast('Gagal membuat gambar menfess.');}
 }
}
document.addEventListener('click',async e=>{
 const btn=e.target.closest('.share-mf-img'); if(!btn)return;
 const payload={name:btn.dataset.name,to:btn.dataset.to,msg:btn.dataset.msg,date:btn.dataset.date,spotifyUrl:btn.dataset.spotify||''};
 if(btn.dataset.mode==='video' || payload.spotifyUrl){
  await openMenfessVideoModal(payload);
  return;
 }
 btn.disabled=true;
 const prev=btn.innerHTML;
 btn.textContent='Menyiapkan...';
 try{
  await shareMenfessAsImage(payload);
 }catch{toast('Gagal membuat gambar menfess.');}
 finally{btn.innerHTML=prev;btn.disabled=false;}
});
