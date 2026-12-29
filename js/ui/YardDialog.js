import {sheetCloseButton} from '../ui/sheetClose.js';
import {italianUI as itUI} from '../i18n.js';
import {esc} from '../utils.js';
export function yardDialog(title,body,options={},setClose=()=>{}) {const previous=document.activeElement,backdrop=document.createElement('div'),sheet=document.createElement('div');backdrop.className='sheet-backdrop is-open';sheet.className='sheet ys-sheet is-open';sheet.setAttribute('role','dialog');sheet.setAttribute('aria-modal','true');sheet.setAttribute('aria-label',title);sheet.innerHTML=`<div class="ys-sheet-header"><h2>${esc(title)}</h2>${sheetCloseButton('yard')}</div><div class="ys-sheet-body">${body}</div>`;document.getElementById('modalRoot').append(backdrop,sheet);
    const close=(force=false)=>{if(force!==true&&options.beforeClose&&options.beforeClose()===false)return;document.removeEventListener('keydown',key);sheet.remove();backdrop.remove();setClose(null);if(previous?.isConnected)previous.focus();};
    const key=e=>{if(document.querySelector('.confirm-sheet'))return;if(e.key==='Escape')close();if(e.key==='Tab'){const nodes=[...sheet.querySelectorAll('button,input,select,textarea,a[href]')].filter(x=>!x.disabled&&!x.hidden);const first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}};
    sheet.querySelector('[data-close]').onclick=close;backdrop.onclick=close;document.addEventListener('keydown',key);setClose(close);sheet.querySelector('[data-close]').focus();return sheet;
  }
