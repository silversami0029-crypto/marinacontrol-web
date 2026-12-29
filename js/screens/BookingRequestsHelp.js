import { italianUI as itUI } from '../i18n.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
// js/screens/BookingRequestsHelp.js

export function requestHeading(prefix, title) {
    return `
        <div class="bkr-pill" id="${prefix}Count">${title}</div>
        <button type="button" class="bkr-icon-btn info-btn" id="${prefix}Help" aria-label="${tr("Help")}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
               stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"/>
            <line x1="12" y1="11" x2="12" y2="16"/>
            <circle cx="12" cy="7.5" r="0.8" fill="currentColor"/>
          </svg>
        </button>`;
}

export function showBookingRequestsHelp() {
    showRequestHelp('bkrHelpGotIt', bookingInstructions());
}

export function showRequestHelp(id, instructions) {
  const previous = document.activeElement;
  const backdrop = document.createElement('div');
  backdrop.className = 'help-backdrop';

  const dialog = document.createElement('div');
  dialog.className = 'help-dialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');

  dialog.innerHTML = `
    <div class="help-scroll">
      ${instructions}
      <div class="help-footer">${tr("Need help? support@marinacontrol.co.uk")}</div>
    </div>
    <div class="help-actions">
      <button type="button" class="help-gotit" id="${id}">${tr("Got it")}</button>
    </div>
  `;

  document.getElementById('modalRoot').append(backdrop, dialog);
  const close = () => {
    backdrop.classList.remove('is-open');
    dialog.classList.remove('is-open');
    if (previous?.isConnected) previous.focus({preventScroll:true});
    setTimeout(() => {
        backdrop.remove();
        dialog.remove();
    }, 220);
  };
  const scroll = dialog.querySelector('.help-scroll');
  scroll.tabIndex = 0;
  dialog.setAttribute('aria-label', dialog.querySelector('.help-pill').textContent);
  const done = dialog.querySelector('.help-gotit');
  dialog.onkeydown = event => {
      if (event.key === 'Escape') close();
      if (event.key === 'Tab') {
          event.preventDefault();
          (document.activeElement === done ? scroll : done).focus({preventScroll:true});
      }
  };
  backdrop.onclick = close;
  done.onclick = close;
  backdrop.classList.add('is-open');
  dialog.classList.add('is-open');
  scroll.focus({preventScroll:true});
}

function bookingInstructions() {
    return `<div class="help-pill">${tr("📅 Booking Requests")}</div>

      <p class="help-desc">${tr("Incoming berth booking requests for your marina. Review each one, check the boat and dates, then approve or decline.")}</p>

      <div class="help-section-title">${tr("What you'll see")}</div>

      ${step('1', itUI('Vessel'), itUI('The boat name requested by the customer'))}
      ${step('2', itUI('Sender'), itUI('Who sent the request (WhatsApp, email or manual) and their phone number'))}
      ${step('3', itUI('Dates'), itUI('Requested arrival and departure dates'))}
      ${step('4', itUI('Message'), itUI('The original message with any special requirements'))}
      ${step('5', itUI('Status'), itUI('NEW, REVIEWING, APPROVED or DECLINED'))}

      <div class="help-divider"></div>

      <div class="help-section-title">${tr("How to handle a request")}</div>

      ${step('1', itUI('Open'), itUI('Tap a card to see the full request'))}
      ${step('2', itUI('Approve'), itUI('Assign a compatible berth for the requested dates'))}
      ${step('3', itUI('More'), itUI('Edit the dates or decline the request'))}

      <div class="help-divider"></div>

      <div class="help-section-title">${tr("💡 Pro Tips")}</div>
      <div class="help-tips">${tr("• Approving creates a berth booking automatically • The vessel is created in MarinaControl if not already registered • Only compatible berths for the vessel size are offered • Maintenance berths are never offered")}</div>

  `;
}

export function step(num, title, body) {
  return `
    <div class="help-step">
      <div class="help-step-num">${num}</div>
      <div class="help-step-text"><b>${title}</b> — ${body}</div>
    </div>
  `;
}
