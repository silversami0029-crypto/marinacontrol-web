import { italianUI as itUI } from '../i18n.js';
import {store} from '../store.js';
import {app} from '../firebase.js';
import {getFunctions,httpsCallable} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import {showBerthMapEditor} from '../screens/BerthMapEditor.js';
import {berthSlots} from './BerthMapGeometry.js';
import {mountLayoutCanvas,reconcileBerthLayout} from './BerthLayoutCanvas.js?v=published-map-proportions';
import {createBerthMapDialogs} from './BerthMapDialog.js';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dots='<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
export function mountEditableBerthMap(host,{clientId,t,onOpen,legacy,planSlots,planUrl}){
 clientId=Number(clientId);const uid=store.authUser?.uid;let dead=false,current=[],state=null,controller=null,camera={},dock='',generation=0,custom=false;
 for(const name of ['yard-storage.css','berth-map-editor.css']){const href=new URL('../../css/'+name,import.meta.url).href;if(![...document.querySelectorAll('link')].some(n=>n.href===href)){const link=document.createElement('link');link.rel='stylesheet';link.href=href;document.head.append(link);}}
 const active=()=>!dead&&host.isConnected&&Number(store.activeClientId)===clientId&&store.authUser?.uid===uid;
 const dialogs=createBerthMapDialogs(),functions=getFunctions(app,'us-central1');
 const call=async(name,data)=>{if(!active())throw Error('Marina changed. Reopen the map.');return (await httpsCallable(functions,name)({clientId,...data})).data;};
    let legacyController = null;
    let initialMapVisible = true;
    const summary = document.getElementById('berthSummary');
    const grid = document.getElementById('berthGrid');
    const summaryDisplay = summary?.style.display || '';

    host.innerHTML = `<div class="bm-controls"><button type="button" data-loading-toggle></button></div>
        <section class="bm-panel" data-layout-loading>
            <div class="login-spinner"><span class="spinner-ring" aria-hidden="true"></span></div>
        </section>`;
    const loadingPanel = host.querySelector('[data-layout-loading]');
    const loadingSpinner = host.querySelector('.login-spinner');
    const loadingToggle = host.querySelector('[data-loading-toggle]');
    const notice = document.createElement('p');
    notice.className = 'pier-map-note bm-load-status';
    notice.setAttribute('role', 'status');
    notice.setAttribute('aria-live', 'polite');
    notice.textContent = t('Loading saved layout…');
    const retryButton = document.createElement('button');
    retryButton.type = 'button';
    retryButton.textContent = t('Retry');
    retryButton.hidden = true;
    retryButton.onclick = () => {
        if (active()) refresh();
    };
    loadingPanel.append(notice);
    host.querySelector('.bm-controls').append(retryButton);

    function syncLoadingView() {
        loadingPanel.hidden = !initialMapVisible;
        loadingToggle.textContent = t(initialMapVisible ? 'List' : 'Map');
        if (grid) {
            grid.hidden = initialMapVisible;
            grid.style.display = initialMapVisible ? 'none' : '';
        }
        if (summary) summary.style.display = summaryDisplay;
    }
    loadingToggle.onclick = () => {
        if (!active()) return;
        initialMapVisible = !initialMapVisible;
        syncLoadingView();
    };
    syncLoadingView();

    function mapIsVisible() {
        if (custom) return !host.querySelector('.bm-panel').hidden;
        if (legacyController) return !host.querySelector('.pier-map-panel').hidden;
        return initialMapVisible;
    }

    function buildLegacy() {
        const visible = mapIsVisible();
        legacyController?.destroy();
        custom = false;
        controller = null;
        camera = {};
        legacyController = legacy(host, {
            clientId,
            t,
            onOpen: berth => {
                if (active()) onOpen(berth);
            }
        });
        const panel = host.querySelector('.pier-map-panel');
        if (panel && panel.hidden === visible) {
            host.querySelector('[data-toggle]').click();
        }
        legacyController.render(current);
        host.append(notice);
    }
 function render(berths){if(!active())return;current=berths.filter(b=>Number(b.clientId)===clientId);custom?draw():legacyController?.render(current);}
 function addMenu(){if(!active())return;host.querySelector('[data-layout-options]')?.remove();if(!state?.canEdit)return;const toolbar=host.querySelector('.pier-map-controls,.bm-controls');if(!toolbar)return;const button=document.createElement('button');button.type='button';button.setAttribute('data-layout-options','');button.setAttribute('aria-label',t('Berth map options'));button.className='bm-options';button.innerHTML=dots;toolbar.append(button);button.onclick=()=>{const menu=dialogs.open('Berth map',`<button class="sheet-item maintenance-menu-action" type="button" data-edit-map><span class="sheet-item-text"><span class="sheet-item-title">${itUI("Edit layout")}</span></span></button><button class="sheet-item maintenance-menu-action" type="button" data-refresh-map><span class="sheet-item-text"><span class="sheet-item-title">${itUI("Refresh layout")}</span></span></button>`);menu.querySelector('[data-edit-map]').onclick=()=>showBerthMapEditor({records:current,planSlots:planSlots(),planUrl,dialog:dialogs.open,call,onPublished:()=>window.dispatchEvent(new CustomEvent('marinacontrol-berth-layout',{detail:{clientId}}))});menu.querySelector('[data-refresh-map]').onclick=()=>{dialogs.close();refresh();};};}
    function buildCustom() {
        const visible = mapIsVisible();
        legacyController?.destroy();
        legacyController = null;
        custom = true;
        camera = {};
 host.innerHTML=`<div class="bm-controls"><button type="button" data-toggle-map>${t(visible?itUI('List'):itUI('Map'))}</button><label data-dock-selector ${visible?'':'hidden'}>${t('Pier / dock')} <select aria-label="${t('Pier / dock')}"></select></label><span data-map-zoom ${visible?'':'hidden'}><button type="button" data-in>+</button><button type="button" data-out>−</button><button type="button" data-fit>${t('Reset view')}</button></span></div><section class="bm-panel" ${visible?'':'hidden'}><div class="pier-map-legend">${[['#22c55e','Available'],['#ef4444','Occupied'],['#f59e0b','Maintenance'],['#3b82f6','Booked'],['#737D89','No berth record']].map(([c,l])=>`<span style="--swatch:${c}">${t(l)}</span>`).join('')}</div><div class="be-canvas"></div><p class="bm-note" role="status"></p></section>`;
 host.querySelector('[data-toggle-map]').onclick=()=>{const panel=host.querySelector('.bm-panel');panel.hidden=!panel.hidden;host.querySelector('[data-dock-selector]').hidden=panel.hidden;host.querySelector('[data-map-zoom]').hidden=panel.hidden;host.querySelector('[data-toggle-map]').textContent=t(panel.hidden?'Map':'List');if(grid){grid.hidden=!panel.hidden;grid.style.display=panel.hidden?'':'none';}if(summary)summary.style.display=summaryDisplay;draw();};
 host.querySelector('select').onchange=e=>{dock=e.target.value;camera={};draw();};host.querySelector('[data-in]').onclick=()=>controller?.zoomIn();host.querySelector('[data-out]').onclick=()=>controller?.zoomOut();host.querySelector('[data-fit]').onclick=()=>controller?.reset();if(grid){grid.hidden=visible;grid.style.display=visible?'none':'';}if(summary)summary.style.display=summaryDisplay;addMenu();draw();}
 function draw(){if(!active()||!state?.published)return;
 const all=new Map((state.berths||[]).map(b=>[b._docId,b]));for(const b of (store.berthsFull||[]))if(Number(b.clientId)===clientId&&b._docId)all.set(b._docId,b);for(const b of current)if(b._docId)all.set(b._docId,b);
 const allSlots=berthSlots([...all.values()]),visible=new Map(current.filter(b=>b._docId).map(b=>[b._docId,b]));const slots=allSlots.map(s=>({...s,record:visible.get(s.id)||null}));
 const select=host.querySelector('select'),docks=[...new Set(allSlots.map(s=>s.zone))].sort();if(dock&&!docks.includes(dock))dock='';select.innerHTML=`<option value="">${t('All piers / docks')}</option>${docks.map(d=>`<option value="${esc(d)}" ${d===dock?'selected':''}>${esc(d)}</option>`).join('')}`;
 const layout=reconcileBerthLayout(state.published,allSlots);controller=mountLayoutCanvas(host.querySelector('.be-canvas'),{layout,slots,cameraState:camera,zone:dock,fitPlanWidth:true,L:t,onOpen:s=>{const b=visible.get(s.id);if(b&&active())onOpen(b);}});
 const placed=new Set(state.published.items.map(i=>i.id)),extra=allSlots.filter(s=>!placed.has(s.id)).length;
 host.querySelector('.bm-note').textContent=t('Drag to pan · use +/− or pinch to zoom. Live marker colours follow the selected date view; background colours may indicate berth sizes.')+(extra?` ${extra} ${t('new berths are shown in the extra area; position them in Edit layout.')}`:'');
 }
    async function refresh() {
        const requestGeneration = ++generation;
        const initialLoad = !custom && !legacyController;
        if (initialLoad) {
            loadingSpinner.hidden = false;
            retryButton.hidden = true;
            retryButton.disabled = true;
            notice.textContent = t('Loading saved layout…');
        }
        try {
            const next = await call('getBerthMapLayout', {});
            if (!active() || requestGeneration !== generation) return;
            state = next;
            if (state.published) {
                buildCustom();
            } else {
                if (!legacyController || custom) buildLegacy();
                notice.textContent = t('Existing plan · managers can upload a custom layout using ⋮.');
                addMenu();
            }
        } catch (error) {
            if (!active() || requestGeneration !== generation) return;
            if (initialLoad) {
                loadingSpinner.hidden = true;
                retryButton.hidden = false;
                notice.textContent = t('Saved layout could not be loaded. Retry or use List.');
            } else {
                const note = custom ? host.querySelector('.bm-note') : notice;
                note.textContent = t('Saved layout could not refresh. Showing the last loaded plan. Reopen this screen to retry.');
            }
        } finally {
            if (active() && requestGeneration === generation) retryButton.disabled = false;
        }
    }
 const published=e=>{if(Number(e.detail?.clientId)===clientId&&active())refresh();};window.addEventListener('marinacontrol-berth-layout',published);
 const unsubscribe=store.subscribe?.(()=>{if(!active())destroy();});const observer=new MutationObserver(()=>{if(!host.isConnected)destroy();});observer.observe(document.getElementById('screen')||document.body,{childList:true,subtree:true});
 function destroy(){if(dead)return;dead=true;generation++;legacyController?.destroy();dialogs.close();if(grid){grid.hidden=false;grid.style.display='';}if(summary)summary.style.display=summaryDisplay;observer.disconnect();unsubscribe?.();window.removeEventListener('marinacontrol-berth-layout',published);}
 refresh();return {render,destroy};
}
