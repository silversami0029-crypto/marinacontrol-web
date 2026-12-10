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
 const {data}=await httpsCallable(getFunctions(app,'us-central1'),name,{timeout:name==='getBoatLifecyclePreview'&&['ARCHIVE','RESTORE'].includes(values.action)?25000:120000})({clientId,boatId:Number(boat.id),...values});
 if(Number(store.activeClientId)!==clientId||auth.currentUser?.uid!==uid)throw Error(t('The marina or account changed. Refresh the vessel list.'));
 return data;
}
export async function manageBoatLifecycle(boat,requestedAction){
 const selected={id:Number(boat.id),clientId:Number(boat.clientId),name:String(boat.name||t('Unnamed vessel'))};
 const action=requestedAction||(boat.lifecycle==='DELETING'?'RESUME':boat.archived?'VIEW':'ARCHIVE');
 const words={ARCHIVE:t('Archive'),DELETE:t('Delete permanently'),RESTORE:t('Restore'),VIEW:t('Archived boat'),RESUME:t('Resume deletion')};
 const root=document.getElementById('modalRoot'),back=document.createElement('div'),sheet=document.createElement('div');
 back.className='confirm-backdrop is-open';sheet.className='confirm-sheet is-open'+(['ARCHIVE','RESTORE'].includes(action)?' confirm-sheet--archive':'');
 sheet.style.maxHeight='85vh';sheet.style.overflowY='auto';sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');
 const heading=document.createElement('h2');heading.className='confirm-title';heading.id='boatLifecycleTitle';heading.textContent=`${words[action]} “${selected.name}”${action==='VIEW'?'':'?'}`;sheet.setAttribute('aria-labelledby',heading.id);sheet.append(heading);
 const message=document.createElement('p');message.className='confirm-message';message.textContent=action==='ARCHIVE'?t('Only this boat will leave the current Boats list. Its records will be kept and it can be restored.'):action==='RESTORE'?t('Return this boat and its retained records to the current Boats list.'):action==='DELETE'?t('Permanently remove only this boat and its associated operational records. This cannot be undone.'):t('Records retained for this boat.');sheet.append(message);
 const status=document.createElement('p');status.setAttribute('role','status');status.style.color='var(--color-text-secondary,#AFBBC7)';status.textContent=t('Loading boat details…');sheet.append(status);
 const body=document.createElement('div');body.style.color='var(--color-text-primary,#F5F7F9)';body.style.textAlign='left';sheet.append(body);
 const actions=document.createElement('div');actions.className='confirm-actions';sheet.append(actions);
 let closed=false,busy=false;const close=()=>{if(busy)return;closed=true;back.remove();sheet.remove();};
 const cancel=document.createElement('button');cancel.type='button';cancel.className='confirm-btn confirm-btn--cancel';cancel.textContent=action==='VIEW'?t('Close'):t('Cancel');cancel.onclick=close;actions.append(cancel);back.onclick=close;
 const confirm=action==='VIEW'?null:document.createElement('button');
 if(confirm){confirm.type='button';confirm.className='confirm-btn confirm-btn--confirm';confirm.textContent=`${words[action]} ${selected.name}`;confirm.disabled=true;actions.append(confirm);}
 root.append(back,sheet);cancel.focus();
 let preview;
 try{preview=await boatLifecycleCall('getBoatLifecyclePreview',selected,{action});if(closed)return;
  if(Number(preview.clientId)!==selected.clientId||Number(preview.boatId)!==selected.id)throw Error(t('The boat reference changed. Close this window and reopen the boat menu.'));
 }catch(e){if(!closed)status.textContent=t('Could not load this boat: ')+(e.message||String(e));return;}
 selected.name=String(preview.name||selected.name);heading.textContent=`${words[action]} “${selected.name}”${action==='VIEW'?'':'?'}`;status.textContent='';
 const counts=document.createElement('p');counts.textContent=Object.entries(preview.counts||{}).map(([k,v])=>`${label(k)}: ${v}`).join(' · ')||t('No associated records');body.append(counts);
 if(action==='VIEW'){
  for(const record of preview.historyPreview||[]){const row=document.createElement('p');row.textContent=`${label(record.collection)}: ${record.title}${record.status?' · '+record.status:''}${record.notes?' — '+record.notes:''}`;body.append(row);}
  return;
 }
 const blocked=action==='ARCHIVE'?preview.archiveBlocked:action==='DELETE'?preview.deleteBlocked:'';
 if(blocked){status.textContent=blocked;const jobs=preview.openWork||[];if(jobs.length){const list=document.createElement('p');list.textContent=t('Open work: ')+jobs.map(w=>w.title).join(' · ');body.append(list);}return;}
 if(action==='ARCHIVE'&&preview.lifecycle!=='ACTIVE'){status.textContent=t('This boat is already archived or being deleted. Refresh the boat list.');return;}
 if(action==='RESTORE'&&preview.lifecycle!=='ARCHIVED'){status.textContent=t('This boat is not archived. Refresh the boat list.');return;}
 let input=null;
 if(action==='DELETE'){
  const prompt=document.createElement('label');prompt.textContent=t('Type the boat name to confirm permanent deletion: ')+selected.name;input=document.createElement('input');input.type='text';input.setAttribute('aria-label',t('Boat name confirmation'));input.autocomplete='off';input.style.cssText='display:block;width:100%;box-sizing:border-box;padding:12px;margin:10px 0;background:var(--appearance-card,#2D3E46);color:var(--appearance-foreground,#fff);border:1px solid #81949D;border-radius:8px;';prompt.append(input);body.append(prompt);
 }
 confirm.textContent=`${words[action]} ${selected.name}`;confirm.disabled=false;
 confirm.onclick=async()=>{
  if(busy||closed)return;if(input&&input.value!==selected.name){status.textContent=t('Type the boat name exactly to confirm.');input.focus();return;}
  busy=true;cancel.disabled=true;confirm.disabled=true;status.textContent=t('Saving…');
  try{
   const result=await boatLifecycleCall(action==='RESUME'?'continueBoatDeletion':'changeBoatLifecycle',selected,{action,revision:preview.revision,manifestHash:preview.manifestHash,...(input?{confirmationName:input.value}:{})});
   busy=false;close();toast((['DELETE','RESUME'].includes(action)?(result.lifecycle==='DELETED'?t('Deleted '):t('Deletion started for ')):action==='RESTORE'?t('Restored '):t('Archived '))+selected.name,{kind:'success'});
  }catch(e){busy=false;cancel.disabled=false;confirm.disabled=false;status.textContent=e.message||String(e);}
 };
}

// Recompute the list whenever either the source rows or the vessel lifecycle changes.
export function onActiveBoatRows(q,clientId,next,error){
 let rows=null,visible=null,stopped=false;
 const emit=()=>{if(stopped||!rows||!visible)return;const docs=rows.docs.filter(d=>visible(d.data()));next({docs,size:docs.length,empty:docs.length===0,metadata:rows.metadata,forEach:fn=>docs.forEach(fn)});};
 const fail=e=>{if(!stopped)error?.(e);};
 const a=onSnapshot(q,s=>{rows=s;emit();},fail),b=watchBoatVisibility(clientId,v=>{visible=v;emit();},fail);
 return ()=>{stopped=true;a();b();};
}
