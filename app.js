
const $=s=>document.querySelector(s);
const read=(key)=>{try{return JSON.parse(localStorage.getItem(key)||'[]')}catch{return []}};
const save=(key,val)=>localStorage.setItem(key,JSON.stringify(val));
let cloudAspirations=[]; let cloudMenfess=[];
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2500)}
function ticketCode(){const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';const bytes=crypto.getRandomValues(new Uint8Array(4));return 'SAVA-'+Array.from(bytes,b=>chars[b%chars.length]).join('')}
function refresh(){
 const a=cloudAspirations,m=cloudMenfess;
 ['#heroCount','#statAspirasi'].forEach(s=>$(s).textContent=a.length);
 ['#heroMenfess','#statMenfess'].forEach(s=>$(s).textContent=m.length);
 renderAdmin();renderMenfess();
}
$('#aspirationForm').addEventListener('submit',async e=>{
 e.preventDefault(); const button=e.target.querySelector('button[type=submit]'); button.disabled=true;
 try {
  const anonymous=$('#aspAnon').checked;
  const item={code:ticketCode(),category:$('#aspCategory').value,name:anonymous?'Anonim':($('#aspName').value.trim()||'Tidak disebutkan'),anonymous,title:$('#aspTitle').value.trim(),message:$('#aspMessage').value.trim(),date:new Date().toISOString(),status:'Baru'};
  if(!window.savaDB) throw new Error('Firebase belum siap. Coba beberapa saat lagi.');
  await window.savaDB.addAspirasi(item); cloudAspirations.unshift(item);
  $('#aspResult').classList.add('show');$('#aspResult').innerHTML=`<b>Terima kasih, aspirasi berhasil dikirim.</b><p>Kode tiket kamu:</p><div class="ticket">${item.code}</div><p class="hint">Simpan kode ini untuk melacak status aspirasi dari perangkat mana pun.</p><button class="btn secondary" type="button" id="copyTicket">Salin kode</button>`;
  $('#copyTicket').onclick=()=>{navigator.clipboard?.writeText(item.code).then(()=>toast('Kode tiket disalin.')).catch(()=>toast('Salin kode tiket secara manual.'))};
  e.target.reset();refresh();toast('Aspirasi berhasil terkirim.');
 } catch(err) { toast('Gagal mengirim: '+(err.message||'Periksa koneksi dan Firestore Rules.')); }
 finally {button.disabled=false;}
});
async function track(){
 const code=$('#ticketInput').value.trim().toUpperCase(); if(!code)return;
 $('#trackResult').textContent='Sedang mencari tiket...';
 try { const item=await window.savaDB.getAspirasiByCode(code);
  $('#trackResult').innerHTML=item?`<div><b>${escapeHTML(item.title)}</b><p>${escapeHTML(item.category)} · ${new Date(item.date).toLocaleDateString('id-ID')}</p><span class="status">${escapeHTML(item.status)}</span><p>${escapeHTML(item.message)}</p>${item.response?`<div class="entry-response"><b>Tanggapan OSIS:</b><p>${escapeHTML(item.response)}</p></div>`:''}<span class="hint">Kode: ${escapeHTML(item.code)}</span></div>`:'Kode tiket tidak ditemukan.';
 } catch(err){$('#trackResult').textContent='Tidak dapat menemukan tiket.';}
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
function showMfView(which){
 $('#mfComposeView').hidden=which!=='compose';
 $('#mfFeedView').hidden=which!=='feed';
 $('.mf-actions').hidden=!!which;
 if(which==='feed') renderMenfess();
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
  cloudMenfess.unshift(item);e.target.reset();refresh();showMfView('feed');toast('Menfess berhasil dikirim.');
 } catch(err){toast(err.message||'Gagal mengirim. Periksa koneksi anda');}
 finally{button.disabled=false;}
});

let isOsis = false;

window.addEventListener('sava-osis-auth-changed', e => {
  isOsis = !!e.detail?.isAuthorized;
  renderMenfess();
});

function renderMenfess() {
  const q = ($('#mfSearch')?.value || '').toLowerCase();

  const items = cloudMenfess.filter(x =>
    (x.message + x.name).toLowerCase().includes(q)
  );

  $('#postList').innerHTML = items.length
    ? items.map(x => {
        const spotify = spotifyTrackUrl(x.spotifyUrl || '');

        const player = spotify
          ? `<iframe class="mf-spotify"
              src="https://open.spotify.com/embed/track/${encodeURIComponent(spotify.id)}"
              title="Pemutar Spotify"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"></iframe>
             <a class="mf-track-link"
              href="${escapeHTML(spotify.url)}"
              target="_blank" rel="noopener noreferrer">
              Buka lagu di Spotify ↗
             </a>`
          : '';

        const deleteButton = isOsis
          ? `<button class="btn danger delete-menfess"
               type="button" data-id="${escapeHTML(x.id)}">
               Hapus Menfess
             </button>`
          : '';

        return `<article class="post">
          <div class="post-top">
            <b>${escapeHTML(x.name)}</b>
            <span>
              ${new Date(x.date).toLocaleDateString('id-ID')}
              · <span class="posttag">Pesan positif</span>
            </span>
          </div>

          <p>${escapeHTML(x.message)}</p>
          ${player}
          ${deleteButton}
        </article>`;
      }).join('')
    : '<div class="empty">Belum ada pesan. Jadilah yang pertama menyebarkan hal baik!</div>';
}

// EVENT HAPUS MENFESS
$('#postList').addEventListener('click', async e => {
  const button = e.target.closest('.delete-menfess');

  if (!button) return;

  if (!isOsis) {
    toast('Hanya pengurus OSIS yang bisa menghapus Menfess.');
    return;
  }

  const id = button.dataset.id;
  if (!id) return;

  if (!confirm('Yakin ingin menghapus Menfess ini secara permanen?')) {
    return;
  }

  button.disabled = true;

  try {
    await window.savaDB.deleteMenfess(id);

    cloudMenfess = cloudMenfess.filter(x => x.id !== id);
    window.cloudMenfessCache = cloudMenfess;

    renderMenfess();
    toast('Menfess berhasil dihapus.');

  } catch(err) {
    button.disabled = false;
    toast('Gagal menghapus Menfess. Periksa koneksi dan Firestore Rules.');
  }
});
function renderAdmin(){
 const q=($('#adminSearch')?.value||'').toLowerCase(),items=cloudAspirations.filter(x=>(x.title+x.category+x.code+x.message).toLowerCase().includes(q));
 $('#adminList').innerHTML=items.length?items.map(x=>`<article class="entry" data-doc-id="${escapeHTML(x.id||x.code)}"><div class="entry-head"><b>${escapeHTML(x.title)}</b><span class="status">${escapeHTML(x.status)}</span></div><p>${escapeHTML(x.message)}</p><div class="hint">${escapeHTML(x.code)} · ${escapeHTML(x.category)} · ${escapeHTML(x.name)} · ${new Date(x.date).toLocaleString('id-ID')}</div>${x.response?`<div class="entry-response"><b>Tanggapan tersimpan:</b><p>${escapeHTML(x.response)}</p></div>`:''}<div class="entry-actions"><select class="admin-status" aria-label="Ubah status"><option ${x.status==='Baru'?'selected':''}>Baru</option><option ${x.status==='Diproses'?'selected':''}>Diproses</option><option ${x.status==='Selesai'?'selected':''}>Selesai</option></select><textarea class="admin-response" maxlength="1200" placeholder="Tulis tanggapan untuk siswa...">${escapeHTML(x.response||'')}</textarea><button class="btn primary save-entry" type="button">Simpan tanggapan & status</button><button class="btn danger delete-entry" type="button">Hapus aspirasi</button></div></article>`).join(''):'<div class="empty">Belum ada aspirasi masuk.</div>';
}
$('#mfSearch').addEventListener('input',renderMenfess);$('#adminSearch').addEventListener('input',renderAdmin);
$('#adminList').addEventListener('click',async e=>{
 const card=e.target.closest('.entry'); if(!card)return;
 const id=card.dataset.docId;
 if(e.target.closest('.save-entry')){
  const btn=e.target.closest('.save-entry');btn.disabled=true;
  try{await window.savaDB.updateAspirasi(id,card.querySelector('.admin-status').value,card.querySelector('.admin-response').value);const row=cloudAspirations.find(x=>(x.id||x.code)===id);if(row){row.status=card.querySelector('.admin-status').value;row.response=card.querySelector('.admin-response').value.trim();}renderAdmin();toast('Tanggapan dan status berhasil disimpan.');}
  catch(err){toast('Gagal menyimpan. Periksa Firestore Rules dan koneksi.');btn.disabled=false;}
 }
 if(e.target.closest('.delete-entry')){
  if(!confirm('Yakin ingin menghapus aspirasi ini secara permanen?'))return;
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
$('#themeBtn').addEventListener('click',()=>{document.body.classList.toggle('dark');localStorage.setItem('sava_theme',document.body.classList.contains('dark')?'dark':'light');$('#themeBtn').textContent=document.body.classList.contains('dark')?'☀':'☾'});
if(localStorage.getItem('sava_theme')==='dark'){document.body.classList.add('dark');$('#themeBtn').textContent='☀'}
const menuTrigger=$('#menuTrigger'),topMenu=$('#topMenu');
document.addEventListener('click',e=>{if(!e.target.closest('.menu-wrap')){topMenu.classList.remove('open');menuTrigger.setAttribute('aria-expanded','false');}});
topMenu.querySelectorAll('[data-target]').forEach(btn=>btn.addEventListener('click',()=>{document.querySelector(btn.dataset.target)?.scrollIntoView({behavior:'smooth'});topMenu.classList.remove('open');menuTrigger.setAttribute('aria-expanded','false');}));
$('#themeMenuBtn').addEventListener('click',()=>{$('#themeBtn').click();topMenu.classList.remove('open');menuTrigger.setAttribute('aria-expanded','false');});
window.addEventListener('sava-menfess-loaded',e=>{cloudMenfess=e.detail;refresh();});
window.addEventListener('sava-aspirasi-loaded',e=>{cloudAspirations=e.detail;refresh();});
$('#year').textContent=new Date().getFullYear();refresh();



(function(){
  document.body.classList.add('single-view');
  const pageIds=['home','fitur','aspirasi','lacak','menfess','osis','tutorial','keterangan','perjanjian'];
  const views=[...document.querySelectorAll('.page-view')];
  function showPage(id, updateHash=true){
    if(!pageIds.includes(id)) id='home';
    views.forEach(v=>v.classList.toggle('active-view',v.dataset.page===id));
    document.querySelectorAll('[data-page-link]').forEach(a=>{
      if(a.dataset.pageLink===id) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');
    });
    if(updateHash && location.hash !== '#'+id) history.replaceState(null,'','#'+id);
    document.getElementById('topMenu')?.classList.remove('open');
    document.getElementById('menuTrigger')?.setAttribute('aria-expanded','false');
    window.scrollTo({top:0,behavior:'smooth'});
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



// First visit: require acknowledgement of the community rules.
(function initCommunityRules(){
  const overlay=document.getElementById('rulesOverlay');
  const accept=document.getElementById('acceptRules');
  if(!overlay || !accept) return;
  const accepted=localStorage.getItem('sava_rules_accepted_v1')==='yes';
  overlay.hidden=accepted;
  document.body.classList.toggle('rules-open',!accepted);
  accept.addEventListener('click',()=>{
    localStorage.setItem('sava_rules_accepted_v1','yes');
    overlay.hidden=true;
    document.body.classList.remove('rules-open');
    document.getElementById('home')?.focus({preventScroll:true});
  });
})();
