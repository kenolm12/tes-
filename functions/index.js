const { onDocumentUpdated } = require('firebase-functions/v2/firestore');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');
initializeApp();
const db=getFirestore();
exports.notifyAspirasiResponse=onDocumentUpdated('aspirasi/{code}',async event=>{
 const before=event.data.before.data();
 const after=event.data.after.data();
 const code=event.params.code;
 const response=(after.response||'').trim();
 if(!after.notifyOnResponse || !response || response===(before.response||'').trim()) return;
 const tokenSnap=await db.collection('pushTokens').doc(code).get();
 if(!tokenSnap.exists) return;
 const token=tokenSnap.data().token;
 if(!token) return;
 try {
  await getMessaging().send({
   token,
   notification:{title:'Aspirasi kamu telah ditanggapi OSIS',body:`${after.judul||'Aspirasi'}: ${response}`.slice(0,180)},
   data:{code,link:'/'}
  });
 } catch(error) {
  console.error('Gagal mengirim FCM untuk tiket',code,error);
  if(error.code==='messaging/registration-token-not-registered' || error.code==='messaging/invalid-registration-token') await tokenSnap.ref.delete();
 }
});
