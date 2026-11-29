import {app,auth,db} from '../firebase.js';
import {getFunctions,httpsCallable} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import {collection,query,where,getDocs,onSnapshot} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import {store} from '../store.js';
import {toast} from '../ui/toast.js';
import {t} from '../i18n.js';
const label=k=>({safety_items:'Safety',staff_work_items:'Staff Work',inspection_work_items:'Inspection work'}[k]||k.replaceAll('_',' ').replace(/^./,s=>s.toUpperCase()));
const unavailable=v=>v.archived===true||['ARCHIVED','DELETING','DELETED'].includes(v.lifecycle);
export async function boatVisibility(clientId){
 const rows=await getDocs(query(collection(db,'boat_lifecycle'),where('clientId','==',Number(clientId))));
 const hidden=new Set(rows.docs.filter(d=>unavailable(d.data())).map(d=>Number(d.data().boatId)));
 return value=>!hidden.has(Number(value.boatId??value.boat_id??value.sourceBoatId??0));
}
export function watchBoatVisibility(clientId,callback,onError){return onSnapshot(query(collection(db,'boat_lifecycle'),where('clientId','==',Number(clientId))),s=>{const hidden=new Set(s.docs.filter(d=>unavailable(d.data())).map(d=>Number(d.data().boatId)));callback(v=>!hidden.has(Number(v.boatId??v.boat_id??v.sourceBoatId??0)));},onError);}
export async function boatLifecycleCall(name,boat,values={}){
 const clientId=Number(store.activeClientId),uid=auth.currentUser?.uid;
 if(!uid||!clientId||Number(boat.clientId)!==clientId)throw Error(t('The marina or account changed. Reopen the vessel.'));
 const {data}=await httpsCallable(getFunctions(app,'us-central1'),name,{timeout:120000})({clientId,boatId:Number(boat.id),...values});
 if(Number(store.activeClientId)!==clientId||auth.currentUser?.uid!==uid)throw Error(t('The marina or account changed. Refresh the vessel list.'));
 return data;
}
export async function manageBoatLifecycle(boat){
 let preview;try{preview=await boatLifecycleCall('getBoatLifecyclePreview',boat);}catch(e){toast(e.message,{kind:'error'});return;}
 const root=document.getElementById('modalRoot'),back=document.createElement('div'),sheet=document.createElement('div');back.className='sheet-backdrop is-open';sheet.className='sheet is-open';
 const title=document.createElement('h2');title.textContent=preview.name;sheet.append(title);
 const text=document.createElement('p');text.textContent=t('Archive keeps the vessel’s records and hides them from active work. Permanent deletion removes its operational records.');sheet.append(text);
 const counts=document.createElement('p');counts.textContent=Object.entries(preview.counts).map(([k,v])=>`${label(k)}: ${v}`).join(' · ')||t('No associated records');sheet.append(counts);
 if(preview.historyPreview?.length){const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent=t('View retained records (up to 30)');details.append(summary);for(const r of preview.historyPreview){const row=document.createElement('p');row.textContent=`${label(r.collection)}: ${r.title} · ${r.status}${r.notes?' — '+r.notes:''}`;details.append(row);}sheet.append(details);}
 const status=document.createElement('p');status.setAttribute('role','status');sheet.append(status);
 if(preview.openWork.length){const list=document.createElement('p');list.textContent=t('Open work: ')+preview.openWork.map(w=>w.title).join(' · ');sheet.append(list);}
 const input=document.createElement('input');input.placeholder=t('Type the vessel name to delete permanently');input.setAttribute('aria-label',input.placeholder);input.style.cssText='background:#2D3E46;color:#fff;width:100%;padding:12px;border:1px solid #81949D;border-radius:8px;box-sizing:border-box;';sheet.append(input);
 const close=()=>{back.remove();sheet.remove();};const buttons=[];let busy=false;
 function button(label,fn){const b=document.createElement('button');b.className='sheet-item';b.textContent=t(label);b.onclick=fn;buttons.push(b);sheet.append(b);return b;}
 async function change(action){
  if(busy)return;busy=true;buttons.forEach(b=>b.disabled=true);
  try{
   const result=await boatLifecycleCall('changeBoatLifecycle',boat,{action,revision:preview.revision,manifestHash:preview.manifestHash,confirmationName:input.value});
   if(result.lifecycle==='DELETING'){status.textContent=t('Deletion started. Cleanup continues on the server.');toast(t('Deletion started. Cleanup continues on the server.'));}
   else toast(action==='RESTORE'?t('Vessel restored'):t('Vessel archived'),{kind:'success'});
   close();
  }catch(e){status.textContent=e.message;busy=false;buttons.forEach(b=>b.disabled=false);}
 }
 if(preview.lifecycle==='DELETING')button('Resume deletion',async()=>{try{await boatLifecycleCall('continueBoatDeletion',boat);close();toast(t('Deletion cleanup resumed.'));}catch(e){status.textContent=e.message;}});
 else if(preview.lifecycle==='ARCHIVED')button('Restore boat',()=>change('RESTORE'));
 else if(!preview.archiveBlocked)button('Archive boat',()=>change('ARCHIVE'));
 if(preview.archiveBlocked&&preview.lifecycle==='ACTIVE'){const p=document.createElement('p');p.textContent=preview.archiveBlocked;sheet.append(p);}
 if(preview.deleteBlocked){const p=document.createElement('p');p.textContent=preview.deleteBlocked;sheet.append(p);}
 else if(preview.lifecycle!=='DELETING')button('Delete permanently',()=>{if(input.value!==preview.name){status.textContent=t('Type the vessel name exactly to confirm.');input.focus();return;}change('DELETE');});
 button('Cancel',()=>{if(!busy)close();});back.onclick=()=>{if(!busy)close();};root.append(back,sheet);
}
// Recompute the list whenever either the source rows or the vessel lifecycle changes.
export function onActiveBoatRows(q,clientId,next,error){
 let rows=null,visible=null,stopped=false;
 const emit=()=>{if(stopped||!rows||!visible)return;const docs=rows.docs.filter(d=>visible(d.data()));next({docs,size:docs.length,empty:docs.length===0,metadata:rows.metadata,forEach:fn=>docs.forEach(fn)});};
 const fail=e=>{if(!stopped)error?.(e);};
 const a=onSnapshot(q,s=>{rows=s;emit();},fail),b=watchBoatVisibility(clientId,v=>{visible=v;emit();},fail);
 return ()=>{stopped=true;a();b();};
}
