import { italianUI as itUI } from '../i18n.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
// js/screens/InventoryHelp.js

export function showInventoryHelp() {
  const backdrop = document.createElement('div');
  backdrop.className = 'help-backdrop';

  const dialog = document.createElement('div');
  dialog.className = 'help-dialog';

  dialog.innerHTML = `
    <div class="help-scroll">
      <div class="help-pill">${tr("📦 Inventory")}</div>

      <p class="help-desc">${tr("Track all your boat's supplies, spare parts, and consumables in one place. Never run out of essentials again.")}</p>

      <p class="help-desc">${tr("Use Assign work to give a specific job to a crew member. The linked Staff account receives it in My Work and gets a personal alert.")}</p>
      ${step('1', tr('Start from the item'), tr('Open the inventory three-dot menu → Assign work, or View → Assign work / view tasks. The Assign work button inside Staff Work assigns existing tasks.'))}
      ${step('2', tr('Give clear instructions'), tr('For example: Count spare oil filters; confirm the count and report any shortage. Enter the work title, instructions, linked crew, optional due date and priority, then Assign work.'))}
      ${step('3', tr('Staff complete and submit'), tr('The linked Staff member receives an alert and finds the job in My Work. Start it, record findings or photos, and submit for review with a completion note. If no Staff account is linked, use Staff Work → Crew account links first.'))}
      ${step('4', tr('Manager reviews'), tr('Open Staff Work → Awaiting review to approve or return the job. Check Existing inventory work before creating the same job again.'))}
      ${step('5', tr('Update actual stock separately'), tr('Approving a task does not change stock, reorder levels, suppliers or responsibility and does not place an order. Use Adjust Quantity for a confirmed stock correction, Receive Stock for a delivery, and Set Reorder Level for the threshold.'))}
      <div class="help-divider"></div>
      <div class="help-section-title">${tr("What can you track?")}</div>

      <div class="help-cat-grid">
        <div class="help-cat">${tr("🔧 Spare Parts")}</div>
        <div class="help-cat">${tr("🛢️ Consumables")}</div>
        <div class="help-cat">${tr("🧴 Cleaning Supplies")}</div>
        <div class="help-cat">${tr("🛟 Safety Gear")}</div>
        <div class="help-cat">${tr("🔨 Tools")}</div>
        <div class="help-cat">${tr("🍽️ Galley Items")}</div>
      </div>

      <div class="help-divider"></div>

      <div class="help-section-title">${tr("How to add inventory?")}</div>

      ${step('1', itUI('Item name'), itUI("Enter item name (e.g., 'Oil Filter', 'Diesel', 'Life Jacket')"))}
      ${step('2', itUI('Type'), itUI('Select type (Spare Parts, Consumables, Safety Gear, etc.)'))}
      ${step('3', itUI('Location'), itUI('Specify location (Engine Room, Galley, Bow Locker, etc.)'))}
      ${step('4', itUI('Quantity'), itUI('Set quantity (how many you have on board)'))}
      ${step('5', itUI('Notes'), itUI('Add notes (part number, supplier, reorder reminder)'))}

      <div class="help-divider"></div>

      <div class="help-section-title">${tr("💡 Pro Tips")}</div>
      <div class="help-tips">${tr("• Update quantities after each trip to avoid shortages • Set low quantity alerts for critical spares • Store part numbers in notes for easy reordering • Track inventory across different storage locations • Take photos of items for quick identification")}</div>

      <div class="help-footer">${tr("Need help? support@marinacontrol.co.uk")}</div>
    </div>

    <div class="help-actions">
      <button type="button" class="help-gotit" id="invHelpGotIt">${tr("Got it")}</button>
    </div>
  `;

  document.getElementById('modalRoot').append(backdrop, dialog);
  requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
    dialog.classList.add('is-open');
  });

  const close = () => {
    backdrop.classList.remove('is-open');
    dialog.classList.remove('is-open');
    setTimeout(() => { backdrop.remove(); dialog.remove(); }, 220);
  };

  backdrop.addEventListener('click', close);
  dialog.querySelector('#invHelpGotIt').addEventListener('click', close);
}

function step(num, title, body) {
  return `
    <div class="help-step">
      <div class="help-step-num">${num}</div>
      <div class="help-step-text"><b>${title}</b> — ${body}</div>
    </div>
  `;
}