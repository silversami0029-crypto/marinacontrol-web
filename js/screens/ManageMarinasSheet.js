import { confirmSheet } from '../ui/confirm.js';
import {attachEmailStatus} from '../PortalEmailStatus.js';
import { applyAppearance, readAppearance, saveAppearance } from '../appearance.js';
import { italianUI as itUI } from '../i18n.js';
import {confirmMarinaLifecycle, lifecycleText as lt} from './MarinaLifecycleSheet.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
import { t, getLocale, languagePicker, getLanguage } from '../i18n.js';
// js/screens/ManageMarinasSheet.js
import { store } from '../store.js';
import { auth } from '../firebase.js';
import { getMyMarinas } from '../db.js';
import { readHeaderLogo, readLogoFile, renderHeaderLogo, saveHeaderLogo } from '../headerLogo.js';
import { esc } from '../utils.js';
import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';

const detailMessages = {
    edit: 'Edit marina details|Modifier les coordonnées du port|Editar datos de la marina|Modifica dati del marina|Marina bilgilerini düzenle|Επεξεργασία στοιχείων μαρίνας|تعديل بيانات المارينا',
    notice: 'Changing the email requires new sender verification. Staff can still issue codes.|Tout changement d’adresse nécessite une nouvelle vérification. Le personnel peut toujours fournir des codes.|Cambiar el correo exige verificar de nuevo el remitente. El personal puede seguir emitiendo códigos.|Se cambi email devi verificare di nuovo il mittente. Il personale può ancora emettere codici.|E-posta değişirse gönderen yeniden doğrulanmalıdır. Personel kod vermeye devam edebilir.|Η αλλαγή email απαιτεί νέα επαλήθευση αποστολέα. Το προσωπικό μπορεί να εκδίδει κωδικούς.|يتطلب تغيير البريد التحقق من المرسل مجددًا. يمكن للموظفين الاستمرار في إصدار الرموز.',
    saved: 'Marina details saved.|Coordonnées du port enregistrées.|Datos de la marina guardados.|Dati del marina salvati.|Marina bilgileri kaydedildi.|Τα στοιχεία της μαρίνας αποθηκεύτηκαν.|تم حفظ بيانات المارينا.',
    conflict: 'Details changed. Reopen the form before saving.|Les données ont changé. Rouvrez le formulaire avant de sauvegarder.|Los datos han cambiado. Vuelva a abrir el formulario antes de guardar.|I dati sono cambiati. Riapri il modulo prima di salvare.|Bilgiler değişti. Kaydetmeden önce formu yeniden açın.|Τα στοιχεία άλλαξαν. Ανοίξτε ξανά τη φόρμα πριν την αποθήκευση.|تغيرت البيانات. أعد فتح النموذج قبل الحفظ.',
    failure: 'Could not confirm marina details. Check the fields and try again.|Vérifiez les champs et réessayez. Les données n’ont pas pu être confirmées.|No se pudieron confirmar los datos. Revise los campos y vuelva a intentarlo.|Impossibile confermare i dati. Controlla i campi e riprova.|Bilgiler doğrulanamadı. Alanları kontrol edip tekrar deneyin.|Δεν επιβεβαιώθηκαν τα στοιχεία. Ελέγξτε τα πεδία και δοκιμάστε ξανά.|تعذر تأكيد البيانات. تحقق من الحقول وحاول مجددًا.'
};

function detailText(key) {
    const index = ['en', 'fr', 'es', 'it', 'tr', 'el', 'ar'].indexOf(getLanguage());
    return detailMessages[key].split('|')[Math.max(0, index)];
}

const logoNotices = {
    en: 'Publishing updates this marina’s logo for all WebApp users, the member portal and security emails.',
    fr: 'La publication met à jour le logo de cette marina pour tous les utilisateurs de la WebApp, le portail membre et les e-mails de sécurité.',
    es: 'Al publicar se actualiza el logotipo de esta marina para todos los usuarios de la WebApp, el portal de socios y los correos de seguridad.',
    it: 'La pubblicazione aggiorna il logo del porto per tutti gli utenti della WebApp, il portale soci e le email di sicurezza.',
    tr: 'Yayınlama, bu marinanın logosunu tüm WebApp kullanıcıları, üye portalı ve güvenlik e-postaları için günceller.',
    el: 'Η δημοσίευση ενημερώνει το λογότυπο της μαρίνας για όλους τους χρήστες της WebApp, την πύλη μελών και τα email ασφαλείας.',
    ar: 'يحدّث النشر شعار هذه المارينا لجميع مستخدمي تطبيق الويب وفي بوابة الأعضاء ورسائل الأمان.'
};

const localLogoNotices = {
    en: 'Logo saved in this browser only. Select it again to retry publishing.',
    fr: 'Logo enregistré dans ce navigateur uniquement. Sélectionnez-le à nouveau pour réessayer.',
    es: 'Logotipo guardado solo en este navegador. Selecciónalo de nuevo para publicarlo.',
    it: 'Logo salvato solo in questo browser. Selezionalo di nuovo per pubblicarlo.',
    tr: 'Logo yalnızca bu tarayıcıya kaydedildi. Yayınlamak için tekrar seçin.',
    el: 'Το λογότυπο αποθηκεύτηκε μόνο εδώ. Επιλέξτε το ξανά για δημοσίευση.',
    ar: 'حُفظ الشعار في هذا المتصفح فقط. حدده مجددًا لإعادة محاولة النشر.'
};

const functions = getFunctions(auth.app, 'us-central1');
let openSheet = null;
const buttonStyle = 'padding:12px;border:1px solid #737D89;border-radius:8px;background:var(--color-bg);color:var(--color-text-primary);font:inherit;cursor:pointer;';
const inviteText = (en, ar) => getLanguage() === 'ar' ? ar : itUI(en);
const inputStyle = 'box-sizing:border-box;width:100%;margin-top:5px;padding:11px;border:1px solid #737D89;border-radius:7px;background:var(--color-bg);color:var(--color-text-primary);font:inherit;';

function demoButtonMarkup(marina, managedMarinas, demoCreated) {
    const availableSource = Number(marina.id) === 5 &&
        marina.role === 'admin' &&
        Number(marina.isActive) === 1 &&
        !marina.archived &&
        marina.lifecycle !== 'DELETING';

    if (!availableSource || demoCreated) {
        return '';
    }

    const alreadyExists = managedMarinas.some((site) => site.name === 'MarinaControl Demo');

    if (alreadyExists) {
        return '';
    }

    const label = getLanguage() === 'it' ? 'Crea demo italiana' : 'Create Italian demo';

    return `<button type="button" data-create-demo style="${buttonStyle}">${label}</button>`;
}

function demoConfirmation(italian, summary) {
    const { readings, charges, unassignedReadings, historicalCharges, incompleteInvoices, skippedMaps } = summary;
    const lines = italian ? [
        'MarinaControl Demo (Italia) da Bandar Al Rowdha',
        'Posti barca: ' + summary.berths + ' · Imbarcazioni: ' + summary.vessels,
        'Letture: ' + readings + ' · Addebiti: ' + charges,
        'Letture senza posto barca: ' + unassignedReadings,
        'Addebiti solo nello storico: ' + historicalCharges
    ] : [
        'MarinaControl Demo (Italy) from Bandar Al Rowdha',
        'Berths: ' + summary.berths + ' · Vessels: ' + summary.vessels,
        'Readings: ' + readings + ' · Charges: ' + charges,
        'Readings kept without a berth: ' + unassignedReadings,
        'Charges kept as history only: ' + historicalCharges
    ];

    if (incompleteInvoices) {
        lines.push(italian
            ? 'Fatture con storico utenze incompleto: ' + incompleteInvoices
            : 'Invoices kept with incomplete utility history: ' + incompleteInvoices);
    }

    if (skippedMaps) {
        lines.push(italian ? 'Mappa non valida esclusa.' : 'Invalid berth map excluded.');
    }

    lines.push('');
    lines.push(italian
        ? 'Nomi e note saranno sostituiti. Importi in EUR senza conversione. Account, messaggi, allegati e credenziali sono esclusi.'
        : 'Names and notes will be replaced. EUR sample amounts use no conversion. Accounts, messages, attachments and credentials are excluded.');

    return lines.join('\n');
}

export function showManageMarinasSheet() {
  if (openSheet || !store.authUser) return;
  const cssUrl = new URL('../../css/marina-lifecycle.css', import.meta.url).href;
  if (![...document.querySelectorAll('link[rel=stylesheet]')].some(link => link.href === cssUrl)) {
    const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = cssUrl; document.head.append(link);
  }
  const uid = store.authUser.uid;
  const sourceClientId = Number(store.activeClientId);
  const canCreate = (store.activeRole || store.userProfile?.role) === 'admin';
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  const sheet = document.createElement('div');
  sheet.className = 'sheet marina-manage-sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-labelledby', 'mmTitle');
  sheet.innerHTML = `
    <div class="marina-sheet-header ml-header">
      <h2 id="mmTitle" class="sheet-title">${t('Manage Marinas')}</h2>
      <button type="button" id="mmHeaderClose" class="ml-header-close" aria-label="${t('Close')}">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="ml-body">
      <label class="ml-visibility">${lt('Show', 'عرض')}
        <select id="mmVisibility">
          <option value="active">${lt('Active marinas', 'المارينات النشطة')}</option>
          <option value="archived">${lt('Archived marinas', 'المارينات المؤرشفة')}</option>
          <option value="all">${lt('All marinas', 'كل المارينات')}</option>
        </select>
      </label>
      <div id="mmList" class="ml-list"></div>
      <div id="mmActions" class="ml-tools">
        ${canCreate ? `<button type="button" id="mmAdd" style="${buttonStyle}">${t('Add Marina')}</button>` : ''}
        <button type="button" id="mmJoin" style="${buttonStyle}">${t('Join Marina')}</button>
        <button type="button" id="mmRefresh" style="${buttonStyle}">${t('Refresh List')}</button>
      </div>
      <div id="mmForm"></div>
      <p id="mmStatus" class="ml-status" role="status" aria-live="polite" hidden></p>
    </div>
    <div class="ml-footer">
      <button type="button" id="mmClose" style="${buttonStyle}width:100%;">${t('Close')}</button>
    </div>`;
  const root = document.getElementById('modalRoot');
  if (!root) return;
  root.append(backdrop, sheet);
  openSheet = sheet;
  const priorFocus = document.activeElement;
  let busy = false, deletionRunning = false, loadingManaged = false, hasManaged = false;
  let managed = [...store.marinas];
  let initialLoad, switchQueued = false;
  const $ = selector => sheet.querySelector(selector);
  function validSession() {
    if (store.authUser?.uid !== uid || Number(store.activeClientId) !== sourceClientId) {
      throw new Error(tr('Your active marina changed. Close this sheet and try again.'));
    }
  }
  function status(message, error = false) {
    $('#mmStatus').textContent = message;
    $('#mmStatus').hidden = !message;
    $('#mmStatus').style.color = error ? 'var(--color-danger, #FF8A80)' : 'var(--color-text-secondary)';
  }
  function setBusy(value, allowInitialSwitch = false) {
    busy = value;
    sheet.querySelectorAll('button,input').forEach(el => {
      el.disabled = value && !(allowInitialSwitch && el.matches('[data-switch]'));
    });
  }
  function close() {
    if (busy && !deletionRunning && !loadingManaged) return;
    sheet.remove(); backdrop.remove(); openSheet = null;
    document.removeEventListener('keydown', onKey);
    if (priorFocus?.isConnected) priorFocus.focus();
  }
  function onKey(event) {
    if (sheet.hasAttribute('data-demo-confirming') || document.querySelector('.marina-lifecycle-confirm')) {
        return;
    }
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    if (event.key !== 'Tab') return;
    const items = [...sheet.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled)')].filter(el => el.offsetParent !== null);
    const first = items[0], last = items.at(-1);
    if (!first) { event.preventDefault(); return; }
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
  document.addEventListener('keydown', onKey);
  backdrop.addEventListener('click', close);
  $('#mmClose').addEventListener('click', close);
  $('#mmHeaderClose').addEventListener('click', close);
  requestAnimationFrame(() => {
    if (!sheet.isConnected) return;
    backdrop.classList.add('is-open'); sheet.classList.add('is-open');
    sheet.querySelector('button')?.focus();
  });
  function renderList() {
    const visibility = $('#mmVisibility').value;
    const visible = managed.filter(m => visibility === 'all' || (visibility === 'archived' ? m.archived || m.lifecycle === 'DELETING' : Number(m.isActive) === 1 && !m.archived));
    $('#mmList').innerHTML = visible.map(m => `
      <div style="border:1px solid #0A8EF7;border-radius:10px;padding:14px;background:var(--ml-marina-card, #172532);">
        <strong>${esc(m.name)}</strong>
        ${m.lifecycle === 'DELETING' ? `<div class="ml-state">${lt('Deletion in progress', 'الحذف قيد التنفيذ')}</div>` : m.archived ? `<div class="ml-state">${lt('Archived', 'مؤرشفة')}</div>` : ''}
        <div style="color:var(--color-text-secondary);font-size:13px;margin-top:4px;">${esc(t(m.role || 'staff'))}${Number(m.id) === sourceClientId ? ' · ' + t('Active') : ''}</div>
        ${Number(m.id) !== sourceClientId && Number(m.isActive) === 1 && !m.archived ? `<button type="button" data-switch="${Number(m.id)}" style="${buttonStyle}margin-top:8px;">${t("Switch to Marina")}</button>` : ''}
        ${m.role === 'admin' && Number(m.isActive) === 1 && !m.archived ? `
          <div style="display:flex;align-items:flex-start;flex-wrap:wrap;gap:10px;margin-top:8px;">
          
            <button type="button" data-invite="${Number(m.id)}" style="${buttonStyle}">${t("Show Invite Code")}</button>
            ${m.lifecycle !== 'DELETING' ? `<button type="button" data-header-logo="${Number(m.id)}" style="${buttonStyle}">${t('Header Logo')}</button>` : ''}
            ${m.lifecycle !== 'DELETING' ? `<button type="button" data-appearance-marina="${Number(m.id)}" style="${buttonStyle}" aria-controls="mmForm">${t('Appearance')}</button>` : ''}
            <div data-invite-panel="${Number(m.id)}" hidden style="flex:1;min-width:200px;border:1px solid #0A8EF7;border-radius:8px;padding:10px;background:var(--color-bg);">
              <div data-invite-message role="status" aria-live="polite" style="font-size:13px;overflow-wrap:anywhere;"></div>
              <div data-invite-controls hidden>
                <label style="display:block;font-size:12px;margin-top:8px;">${t('Invite Code:')}
                  <input data-invite-code readonly aria-label="${t('Invite code')}" style="${inputStyle}direction:ltr;text-align:center;font-weight:700;font-size:18px;letter-spacing:2px;">
                </label>
                <button type="button" data-copy-invite style="${buttonStyle}margin-top:8px;width:100%;">${t('Copy')}</button>
              </div>
            </div>
          </div>` : ''}
        ${m.role === 'admin' ? `<div class="ml-actions">${m.lifecycle === 'DELETING' ? (m.canResume ? `<button type="button" data-resume="${Number(m.id)}" style="${buttonStyle}">${lt('Resume deletion', 'استئناف الحذف')}</button>` : '') : `<button type="button" data-lifecycle="${m.archived ? 'RESTORE' : 'ARCHIVE'}" data-marina="${Number(m.id)}" style="${buttonStyle}color:var(--accent-teal,#26A69A);">${m.archived ? lt('Restore marina', 'استعادة المارينا') : lt('Archive marina', 'أرشفة المارينا')}</button><button type="button" data-lifecycle="DELETE" data-marina="${Number(m.id)}" style="${buttonStyle}color:var(--color-danger,#FF8A80);">${lt('Delete marina', 'حذف المارينا')}</button>`}</div>` : ''}
      </div>`).join('') || `<p class="ml-empty">${!hasManaged ? lt('Loading marinas…', 'جارٍ تحميل المارينات…') : visibility === 'archived' ? lt('No archived marinas.', 'لا توجد مارينات مؤرشفة.') : lt('No marinas in this view.', 'لا توجد مارينات في هذا العرض.')}</p>`;
    const demoButton = $('#mmList').querySelector('[data-create-demo]');

    if (demoButton) {
        demoButton.onclick = async () => {
            if (busy || sheet.hasAttribute('data-demo-confirming') || sheet.hasAttribute('data-demo-created')) {
                return;
            }

            const italian = getLanguage() === 'it';

            let preview;
            const checking = italian ? 'Verifica dei dati…' : 'Checking the source marina…';

            await run(async () => {
                preview = await call('cloneItalianDemo', {
                    sourceClientId: 5,
                    preview: true
                });
                status('');
            }, checking);

            if (preview && !Number.isInteger(preview.summary?.unassignedReadings)) {
                status(italian ? 'Aggiorna cloneItalianDemo.' : 'Update cloneItalianDemo before creating the demo.', true);
                return;
            }

            if (!preview?.preview || !preview.revision || !sheet.isConnected || !demoButton.isConnected) {
                return;
            }

            demoButton.focus();
            sheet.setAttribute('data-demo-confirming', '');
            let confirmed;

            try {
                confirmed = await confirmSheet({
                    action: 'confirm',
                    title: italian ? 'Crea demo italiana' : 'Create Italian demo',
                    message: demoConfirmation(italian, preview.summary),
                    cancelText: t('Cancel'),
                    confirmText: italian ? 'Crea demo' : 'Create demo'
                });
            } finally {
                sheet.removeAttribute('data-demo-confirming');
            }

            if (!confirmed || !sheet.isConnected || !demoButton.isConnected) {
                return;
            }

            const progress = italian ? 'Creazione di MarinaControl Demo…' : 'Creating MarinaControl Demo…';

            return run(async () => {
                const result = await call('cloneItalianDemo', {
                    sourceClientId: 5,
                    revision: preview.revision,
                    confirm: 'it-marinacontrol-demo'
                });

                sheet.setAttribute('data-demo-created', '');
                demoButton.remove();
                await loadAndSwitch(result.clientId);
            }, progress);
        };
    }

    $('#mmList').querySelectorAll('[data-header-logo]').forEach(button => {
        const target = visible.find(item => Number(item.id) === Number(button.dataset.headerLogo));
        if (target && target.clientType !== 'yacht_operator' && target.lifecycle !== 'ARCHIVED') {
            const edit = document.createElement('button');
            edit.type = 'button';
            edit.className = 'mc-button mc-button--secondary';
            edit.dataset.editMarina = String(target.id);
            edit.textContent = detailText('edit');
            edit.setAttribute('aria-controls', 'mmForm');
            edit.setAttribute('aria-label', detailText('edit') + ' · ' + target.name);
            edit.onclick = async () => {
                let record;
                await run(async () => {
                    record = await detailRequest(Number(target.id), 'READ');
                });
                if (record && sheet.isConnected) showForm('edit', record);
            };
            button.parentElement.append(edit);
        }
        if (target) attachEmailStatus(button.parentElement, target, getLanguage(), call);
      button.onclick = () => {
        const marina = managed.find(m => Number(m.id) === Number(button.dataset.headerLogo));
        if (marina) showHeaderLogoForm(marina);
      };
    });
    $('#mmList').querySelectorAll('[data-appearance-marina]').forEach(button => {
      button.onclick = () => {
        const marina = managed.find(m => Number(m.id) === Number(button.dataset.appearanceMarina));
        if (marina) showAppearanceForm(marina);
      };
    });
    $('#mmList').querySelectorAll('[data-lifecycle]').forEach(button => button.onclick = () => run(async () => {
      const clientId = Number(button.dataset.marina), action = button.dataset.lifecycle;
      const preview = await call('getMarinaLifecyclePreview', {clientId, sourceClientId});
      if (action !== 'RESTORE' && preview.blocked) { status(preview.blocked, true); return; }
      const confirmation = await confirmMarinaLifecycle(preview, action);
      if (!confirmation || !sheet.isConnected) return;
      validSession();
      await call('changeMarinaLifecycle', {clientId, sourceClientId, revision: preview.revision, action, ...confirmation});
      if (action === 'DELETE') { await loadManaged(); await resumeDeletion(clientId); }
      else { await loadManaged(); status(action === 'RESTORE' ? lt('Marina restored.', 'تمت استعادة المارينا.') : lt('Marina archived. Its records are preserved.', 'تمت أرشفة المارينا مع الاحتفاظ بسجلاتها.')); }
    }));
    $('#mmList').querySelectorAll('[data-resume]').forEach(button => button.onclick = () => run(() => resumeDeletion(Number(button.dataset.resume))));
    $('#mmList').querySelectorAll('[data-switch]').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (switchQueued || (busy && !initialLoad)) return;
        const clientId = Number(btn.dataset.switch);
        switchQueued = true;
        const message = lt('Switching marina…', 'جارٍ تبديل المرسى…');
        status(message);
        try {
          await initialLoad;
          if (!sheet.isConnected) return;
          await run(async () => {
            const { switchMarina } = await import('../router.js');
            await switchMarina(clientId);
          }, message);
        } finally {
          switchQueued = false;
        }
      });
    });
    $('#mmList').querySelectorAll('[data-invite]').forEach(btn => {
      const panel = $('#mmList').querySelector(`[data-invite-panel="${btn.dataset.invite}"]`);
      const message = panel.querySelector('[data-invite-message]');
      const controls = panel.querySelector('[data-invite-controls]');
      const codeInput = panel.querySelector('[data-invite-code]');
      btn.addEventListener('click', async () => {
        if (busy) return;
        panel.hidden = false;
        controls.hidden = true;
        message.style.color = '#AEB6C1';
        message.textContent = inviteText('Loading invite code…', 'جارٍ تحميل رمز الدعوة…');
        setBusy(true);
        try {
          const result = await call('getMarinaInvite', {clientId: Number(btn.dataset.invite)});
          validSession();
          if (!sheet.isConnected) return;
          const code = String(result?.inviteCode || '').trim();
          if (!code) throw new Error(inviteText('No invite code returned. Please try again.', 'لم يتم إرجاع رمز دعوة. حاول مجدداً.'));
          codeInput.value = code;
          controls.hidden = false;
          message.textContent = inviteText('Anyone with this code can join as staff. Share it only with authorised colleagues.', 'يمكن لمن لديه هذا الرمز الانضمام كموظف. شاركه مع الزملاء المصرّح لهم فقط.');
        } catch (error) {
          console.error('[marina invite]', error);
          message.style.color = '#FF8A80';
          message.textContent = error.message || inviteText('Unable to load invite code. Please try again.', 'تعذّر تحميل رمز الدعوة. حاول مجدداً.');
        } finally {
          if (sheet.isConnected) setBusy(false);
        }
      });
      panel.querySelector('[data-copy-invite]').addEventListener('click', async () => {
        try {
          validSession();
          await navigator.clipboard.writeText(codeInput.value);
          message.style.color = '#3DD68C';
          message.textContent = t('Invite code copied');
        } catch {
          codeInput.focus();
          codeInput.select();
          message.style.color = '#AEB6C1';
          message.textContent = inviteText('Select and copy the code manually.', 'حدّد الرمز وانسخه يدوياً.');
        }
      });
    });
  }
  async function loadManaged() {
    loadingManaged = true;
    $('#mmClose').disabled = false;
    $('#mmHeaderClose').disabled = false;
    try {
      const result = await call('listMarinaLifecycle', {});
      if (!sheet.isConnected) return;
      managed = result.marinas;
      hasManaged = true;
      store.marinas = managed.filter(m => Number(m.isActive) === 1 && !m.archived);
      renderList();
      status('');
    } finally { loadingManaged = false; }
  }
  async function resumeDeletion(clientId) {
    deletionRunning = true;
    try {
      while (sheet.isConnected) {
        validSession();
        setBusy(true); $('#mmClose').disabled = false; $('#mmHeaderClose').disabled = false;
        const result = await call('continueMarinaDeletion', {clientId});
        if (!sheet.isConnected) return;
        if (result.done) { await loadManaged(); status(lt('Test marina and linked records deleted.', 'تم حذف مارينا الاختبار وسجلاتها المرتبطة.')); return; }
        status(result.waiting ? lt('Deletion started. Waiting for earlier requests to finish. You can close this sheet and resume deletion later under Archived marinas.', 'بدأ الحذف. ننتظر انتهاء الطلبات السابقة. يمكنك إغلاق النافذة واستئناف الحذف لاحقاً ضمن المارينات المؤرشفة.') : lt('Deleting linked records… ', 'جارٍ حذف السجلات المرتبطة… ') + Number(result.deletedRoots || 0));
        await new Promise(resolve => setTimeout(resolve, Math.max(1000, Math.min(5000, Number(result.retryAfter || 1000)))));
      }
    } catch (error) {
      if (sheet.isConnected) { try { await loadManaged(); } catch {} }
      throw error;
    } finally { deletionRunning = false; }
  }
  async function call(name, data) {
    validSession();
    const timeout = /MarinaLifecycle|MarinaDeletion|cloneItalianDemo/.test(name) ? 550000 : 70000;
    const result = await httpsCallable(functions, name, {timeout})(data);
    validSession();
    return result.data;
  }
  async function run(action, waitingMessage = lt('Please wait…', 'يرجى الانتظار…'), allowInitialSwitch = false) {
    if (busy) return;
    setBusy(true, allowInitialSwitch); status(waitingMessage);
    try { validSession(); await action(); }
    catch (error) { console.error('[manage marinas]', error); status(error.message || itUI('Unable to complete this action.'), true); }
    finally { if (sheet.isConnected) setBusy(false); }
  }
  async function loadAndSwitch(id) {
    // The backend action has succeeded; do not encourage repeating marina creation.
    status('Marina saved. Loading your marina list…');
    try {
      await auth.currentUser.getIdToken(true);
      const marinas = (await getMyMarinas(uid, store.userProfile?.userId || 0))
        .filter(m => Number(m.isActive) === 1);
      validSession();
      store.marinas = marinas;
      if (!marinas.some(m => Number(m.id) === Number(id))) throw new Error(tr('New marina not yet visible'));
      // Storage failure must not repeat an already successful backend operation.
      localStorage.setItem(`marinacontrol.activeMarina.${uid}`, String(id));
      const route = location.hash.split('?')[0];
      const safeRoute = route === '#/boat-dashboard' ? '#/boats' : (route || '#/boats');
      history.replaceState(null, '', `${location.pathname}${location.search}${safeRoute}`);
      location.reload();
    } catch (error) {
      console.error('[manage marinas] refresh after save failed', error);
      status('Marina saved successfully. Close this sheet and refresh the WebApp to load it.');
      renderList();
    }
  }
  $('#mmRefresh').addEventListener('click', () => run(async () => {
    await loadManaged(); status(lt('Marina list refreshed.', 'تم تحديث قائمة المارينات.'));
  }));
  function showAppearanceForm(marina) {
    const clientId = Number(marina.id);
    const selected = readAppearance(uid, clientId);
    const form = $('#mmForm');
    form.innerHTML = `
      <label class="ml-visibility ml-appearance">${esc(t('Appearance'))} · ${esc(marina.name)}
        <select data-appearance-choice>
          <option value="dark" ${selected === 'dark' ? 'selected' : ''}>${esc(t('Dark theme'))}</option>
          <option value="light" ${selected === 'light' ? 'selected' : ''}>${esc(t('Light theme'))}</option>
          <option value="ocean" ${selected === 'ocean' ? 'selected' : ''}>${esc(t('Ocean theme'))}</option>
        </select>
      </label>
      <p class="ml-appearance-note">${esc(t('Saved for this marina in this browser.'))}</p>`;
    const picker = form.querySelector('[data-appearance-choice]');
    picker.addEventListener('change', () => {
      try {
        validSession();
        if (!saveAppearance(uid, clientId, picker.value)) throw new Error(t('Could not save appearance.'));
        if (clientId === sourceClientId) applyAppearance(uid, clientId);
        status('');
      } catch (error) {
        picker.value = readAppearance(uid, clientId);
        status(error.message, true);
      }
    });
    picker.focus();
    picker.scrollIntoView({ block: 'nearest' });
  }

  function showHeaderLogoForm(marina, focus = true) {
    const clientId = Number(marina.id);
    const settings = readHeaderLogo(clientId);
    const form = $('#mmForm');
    form.innerHTML = `
      <div class="ml-actions" style="margin-top:16px;">
        <strong style="width:100%;">${t('Header Logo')} · ${esc(marina.name)}</strong>
        <p style="width:100%;margin:0;color:var(--color-text-secondary);">${esc(logoNotices[getLanguage()] || logoNotices.en)}</p>
        <button type="button" data-logo-default style="${buttonStyle}" aria-pressed="${!settings.enabled}">${t('MarinaControl logo')}</button>
        ${settings.image ? `<button type="button" data-logo-saved style="${buttonStyle}" aria-pressed="${settings.enabled}">${t('Use saved marina logo')}</button>` : ''}
        <button type="button" data-logo-upload style="${buttonStyle}">${t(settings.image ? 'Replace marina logo' : 'Upload marina logo')}</button>
        <input type="file" accept="image/png,image/jpeg,image/webp" hidden>
      </div>`;
    const defaultButton = form.querySelector('[data-logo-default]');
    const upload = form.querySelector('[data-logo-upload]');
    const file = form.querySelector('input');
    if (focus) {
      status('');
      form.scrollIntoView({ block: 'nearest' });
      defaultButton.focus({ preventScroll: true });
    }

    async function apply(value, message, control) {
        validSession();
        const target = managed.find(m => Number(m.id) === clientId);
        if (target?.role !== 'admin' || Number(target.isActive) !== 1
            || target.archived || target.lifecycle === 'DELETING') {
            throw new Error(t('This marina is no longer available for editing.'));
        }
        const cached = saveHeaderLogo(clientId, value);
        renderHeaderLogo(store.activeClientId);
        let published = false;
        try {
            const publish = httpsCallable(functions, 'boatServiceStaff');
            await publish({
                action: 'SAVE_PORTAL_BRAND',
                clientId,
                logo: value.enabled ? value.image : ''
            });
            published = true;
        } catch {
            // Keep the existing browser-local choice available during outages.
        }
        validSession();
        showHeaderLogoForm(target, false);
        form.querySelector(control)?.focus({ preventScroll: true });
        const localNotice = cached
            ? localLogoNotices[getLanguage()] || localLogoNotices.en
            : t('Could not save. Try again.');
        status(published ? t(message) : localNotice, !published);
        $('#mmStatus').scrollIntoView({ block: 'nearest' });
    }

    defaultButton.onclick = () => run(() => apply(
      { ...readHeaderLogo(clientId), enabled: false }, 'MarinaControl logo selected.', '[data-logo-default]'));
    const saved = form.querySelector('[data-logo-saved]');
    if (saved) saved.onclick = () => run(() => apply(
      { ...readHeaderLogo(clientId), enabled: true }, 'Marina logo selected.', '[data-logo-saved]'));
    upload.onclick = () => file.click();
    file.onchange = () => {
      const selected = file.files[0];
      file.value = '';
      if (selected) run(async () => {
        const image = await readLogoFile(selected);
        await apply({ image, enabled: true }, 'Marina logo saved.', '[data-logo-upload]');
      });
    };
  }

    async function detailRequest(clientId, action, changes = {}) {
        try {
            const record = await call('manageMarinaDetails', {clientId, action, ...changes});
            if (record?.clientId !== clientId || !record.details || (action === 'READ' && !record.revision)) {
                throw new Error();
            }
            return record;
        } catch (error) {
            throw new Error(detailText(error.code === 'functions/aborted' ? 'conflict' : 'failure'));
        }
    }

    function showForm(mode, record) {
        const editing = mode === 'edit';
        const adding = mode === 'add';
        const submit = editing ? t('Save') : adding ? itUI('Create Marina') : tr('Join Marina');
        $('#mmForm').innerHTML = `
          <form id="mmDetails" style="display:grid;gap:12px;margin-top:16px;">
            ${editing ? `<strong>${detailText("edit")} · ${esc(record.details.name)}</strong>` : ""}
            ${adding || editing ? `
              <label>${t("Marina name")}<input name="name" required maxlength="120" style="${inputStyle}"></label>
              <label>${t("Country code (e.g. ES, AE, GB)")}<input name="countryCode" required minlength="2" maxlength="2" pattern="[A-Za-z]{2}" style="${inputStyle}"></label>
              <label>${t("Email (optional)")}<input name="email" type="email" maxlength="254" style="${inputStyle}"></label>
              <label>${t("Phone (optional)")}<input name="phone" type="tel" maxlength="50" style="${inputStyle}"></label>
              <p class="ml-appearance-note" style="margin:0;color:var(--color-text-secondary);">${editing ? detailText("notice") : t("The new marina joins the current marina’s organisation. You will be its administrator.")}</p>
            ` : `
              <label>${t("Invite code")}<input name="inviteCode" required minlength="6" maxlength="32" pattern="[A-Za-z0-9]{6,32}" autocomplete="off" style="${inputStyle}"></label>
              <label>${t("Your name")}<input name="displayName" required minlength="2" maxlength="100" value="${esc(store.userProfile?.name || '')}" style="${inputStyle}"></label>
              <p style="margin:0;color:var(--color-text-secondary);">${t("Use the invite code provided by that marina’s administrator. Joining requires a verified email.")}</p>
            `}
            ${editing ? `<div class="ml-actions">
                <button class="mc-button mc-button--primary" type="submit">${submit}</button>
                <button class="mc-button mc-button--secondary" type="button" data-cancel-edit>${t('Cancel')}</button>
            </div>` : `<button type="submit" style="${buttonStyle}background:#0A8EF7;border-color:#0A8EF7;">${submit}</button>`}
          </form>`;
        status('');
        if (editing) {
            const form = $('#mmDetails');
            for (const key of ['name', 'countryCode', 'email', 'phone']) {
                form.elements.namedItem(key).value = record.details[key];
            }
            form.querySelector('[data-cancel-edit]').onclick = () => {
                $('#mmForm').replaceChildren();
                status('');
                $('[data-edit-marina="' + record.clientId + '"]')?.focus();
            };
        }
        $('#mmDetails input')?.focus();
        $('#mmDetails').addEventListener('submit', event => {
            event.preventDefault();
            const data = Object.fromEntries(new FormData(event.currentTarget));
            run(async () => {
                if (editing) {
                    const {clientId, revision} = record;
                    const result = await detailRequest(clientId, 'SAVE', {revision, details: data});
                    $('#mmForm').replaceChildren();
                    const {name, countryCode} = result.details;
                    for (const item of [...managed, ...store.marinas]) {
                        if (Number(item.id) === clientId) Object.assign(item, {name, countryCode});
                    }
                    if (clientId === sourceClientId && store.activeMarina) {
                        Object.assign(store.activeMarina, result.details);
                    }
                    renderList();
                    status(detailText('saved') + (result.emailChanged ? ' ' + detailText('notice') : ''));
                    $('[data-edit-marina="' + clientId + '"]')?.focus();
                    return;
                }
                const result = adding
                    ? await call('createMarina', {...data, sourceClientId})
                    : await call('redeemMarinaInvite', {...data, inviteCode: data.inviteCode.trim().toUpperCase()});
                // Prevent a second submission after a successful save, even if refresh fails.
                $('#mmForm').replaceChildren();
                await loadAndSwitch(result.marina?.id || result.client?.id);
            });
        });
    }
  $('#mmAdd')?.addEventListener('click', () => {
    $('#mmForm').innerHTML = `
      <h3 style="margin:18px 0 12px;">${t("Add Marina")}</h3>
      <div style="display:grid;gap:10px;">
        <button type="button" id="mmSingle" style="${buttonStyle}text-align:left;">${t("Add Single Marina")}<br><small>${t("Add one marina manually")}</small></button>
        <button type="button" id="mmBulk" style="${buttonStyle}text-align:left;">${t("Bulk Import")}<br><small>${t("Import multiple marinas from a CSV file")}</small></button>
      </div>`;
    status('');
    $('#mmSingle').addEventListener('click', () => showForm('add'));
    $('#mmBulk').addEventListener('click', showBulkForm);
    $('#mmSingle').focus();
  });
  function showBulkForm() {
    $('#mmForm').innerHTML = `
      <form id="mmBulkForm" style="display:grid;gap:12px;margin-top:18px;">
        <h3 style="margin:0;">${t("Bulk Import Marinas")}</h3>
        <p style="margin:0;color:var(--color-text-secondary);">${t("CSV columns: name,countryCode,email,phone. Name and two-letter country code are required. Maximum 50 marinas.")}</p>
        <button type="button" id="mmTemplate" style="${buttonStyle}">${t("Download CSV Template")}</button>
        <label>${t("CSV file")}<input name="csv" type="file" accept=".csv,text/csv" required style="${inputStyle}"></label>
        <div id="mmPreview" style="color:var(--color-text-secondary);"></div>
        <button type="submit" style="${buttonStyle}background:#0A8EF7;">${t("Import Marinas")}</button>
      </form>`;
    status('');
    $('#mmTemplate').addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob(['name,countryCode,email,phone\r\n'], {type:'text/csv;charset=utf-8'}));
      const link = document.createElement('a');
      link.href = url; link.download = 'marinas-template.csv'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    let prepared = null;
    $('#mmBulkForm input').addEventListener('change', async event => {
      prepared = null;
      const file = event.target.files[0];
      if (!file) return;
      try {
        if (file.size > 1024 * 1024) throw new Error(tr('CSV file must be smaller than 1 MB.'));
        prepared = parseMarinaCsv(await file.text());
        $('#mmPreview').textContent = tr('marinaImportReady', {count: prepared.length});
        status('');
      } catch (error) { status(error.message, true); $('#mmPreview').textContent = ''; }
    });
    $('#mmBulkForm').addEventListener('submit', event => {
      event.preventDefault();
      if (!prepared) { status('Select a valid CSV file first.', true); return; }
      const rows = prepared;
      run(async () => {
        // Remove submission controls: partial imports must not be submitted twice.
        $('#mmForm').replaceChildren();
        let added = 0, skipped = 0;
        const errors = [];
        const existing = new Set(store.marinas.map(m => `${m.name.trim().toLowerCase()}|${m.countryCode || ''}`));
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          const key = `${row.name.toLowerCase()}|${row.countryCode}`;
          if (existing.has(key)) { skipped++; continue; }
          status(`Importing marina ${i + 1} of ${rows.length}…`);
          try {
            await call('createMarina', {...row, sourceClientId});
            existing.add(key); added++;
          } catch (error) {
            errors.push(`${row.name}: ${error.message || itUI('Creation failed')}`);
            // Stop on access/session/network errors; their outcome may be uncertain.
            if (['functions/unauthenticated', 'functions/permission-denied', 'functions/unavailable', 'functions/deadline-exceeded', 'functions/internal'].includes(error.code) || store.authUser?.uid !== uid) break;
          }
        }
        try {
          store.marinas = (await getMyMarinas(uid, store.userProfile?.userId || 0)).filter(m => Number(m.isActive) === 1);
          renderList();
        } catch (error) { errors.push('Refresh the WebApp to load the updated marina list.'); }
        const notProcessed = rows.length - added - skipped - errors.filter(e => !e.startsWith('Refresh')).length;
        status(`Import complete: ${added} added · ${skipped} skipped · ${errors.filter(e => !e.startsWith('Refresh')).length} failed${notProcessed > 0 ? ` · ${notProcessed} not processed` : ''}.${errors.length ? '\n' + errors.join('\n') : ''}`, errors.length > 0);
      });
    });
  }
  $('#mmJoin').addEventListener('click', () => showForm('join'));
  $('#mmVisibility').onchange = renderList;
  renderList();
  initialLoad = run(loadManaged, lt('Loading marinas…', 'جارٍ تحميل المارينات…'), true)
    .finally(() => { initialLoad = undefined; });
}

// RFC-style CSV quoting: supports commas, escaped quotes and line breaks in fields.
export function parseMarinaCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false, closed = false;
  text = String(text).replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') { quoted = false; closed = true; }
      else field += ch;
    } else if (ch === '"') {
      if (field || closed) throw new Error(tr('Invalid CSV quoting.'));
      quoted = true;
    } else if (ch === ',' || ch === '\n' || ch === '\r') {
      row.push(field); field = ''; closed = false;
      if (ch !== ',') {
        if (row.some(v => v.trim())) rows.push(row);
        row = [];
        if (ch === '\r' && text[i + 1] === '\n') i++;
      }
    } else {
      if (closed && !/\s/.test(ch)) throw new Error(tr('Unexpected text after a quoted CSV field.'));
      if (!closed) field += ch;
    }
  }
  if (quoted) throw new Error(tr('Unclosed quoted CSV field.'));
  row.push(field);
  if (row.some(v => v.trim())) rows.push(row);
  if (rows.length < 2) throw new Error(tr('CSV must contain a header and at least one marina.'));
  const header = rows.shift().map(v => v.trim().toLowerCase());
  if (new Set(header).size !== header.length || !header.includes('name') || !header.includes('countrycode')) {
    throw new Error(tr('CSV requires unique column headers including name and countryCode.'));
  }
  if (rows.length > 50) throw new Error(tr('Import a maximum of 50 marinas at a time.'));
  return rows.map((values, index) => {
    if (values.length !== header.length) throw new Error(`Row ${index + 2}: column count does not match the header.`);
    const get = name => (values[header.indexOf(name)] || '').trim();
    const marina = {name:get('name'), countryCode:get('countrycode').toUpperCase(), email:get('email'), phone:get('phone')};
    if (!marina.name || marina.name.length > 120 || !/^[A-Z]{2}$/.test(marina.countryCode) || marina.email.length > 254 || marina.phone.length > 50) {
      throw new Error(`Row ${index + 2}: check name, country code and contact lengths.`);
    }
    if (marina.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(marina.email)) throw new Error(`Row ${index + 2}: invalid email.`);
    return marina;
  });
}
