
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
  const reportBtn=x.id?`<button type="button" class="lapor" data-id="${escapeHTML(x.id)}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2 21h20zM12 10v5m0 3h.01"/></svg> Laporkan</button>`:'';
  return `<article class="post"><div class="post-top"><b>${escapeHTML(x.name)}</b><span>${new Date(x.date).toLocaleDateString('id-ID')} · <span class="posttag">Pesan positif</span></span></div><div class="post-to-row"><span class="post-to-badge">Untuk: ${escapeHTML(x.to||'Umum')}</span></div><p>${escapeHTML(x.message)}</p>${player}<div class="mf-expanded-actions">${reportBtn}</div></article>`;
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
 if(e.key==='Escape' && !deleteDialogOpen && document.querySelector('.mf-card-overlay'))closeMenfessCard();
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

