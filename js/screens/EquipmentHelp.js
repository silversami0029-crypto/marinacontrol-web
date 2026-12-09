import { t as tr, getLanguage } from '../i18n.js';
import { equipmentHelpCopy } from './EquipmentHelpCopy.js';
// js/screens/EquipmentHelp.js

export function showEquipmentHelp() {
  const copy = equipmentHelpCopy[getLanguage()] ?? equipmentHelpCopy.en;
  const backdrop = document.createElement('div');
  backdrop.className = 'help-backdrop';

  const dialog = document.createElement('div');
  dialog.className = 'help-dialog';

  dialog.innerHTML = `
    <div class="help-scroll">
      <div class="help-pill">${tr("⚙️ Equipment")}</div>

      <p class="help-desc">${tr("Keep equipment details together and assign specific jobs to your crew.")}</p>
      <p class="help-desc">${tr("Use Assign work to give a specific job to a crew member. The linked Staff account receives it in My Work and gets a personal alert.")}</p>
      <div class="help-section-title">${tr("How to create and complete an equipment job")}</div>
      ${step('1', tr('Open the equipment menu'), tr('Select the three dots on the equipment record, then choose Assign work. You can also open View → Assign work / view tasks.'))}
      ${step('2', tr('Describe what needs doing'), tr('Use a clear title, such as Check galley unit power supply. In Instructions, explain what to check and what result to report.'))}
      ${step('3', tr('Choose the crew member'), tr('Select a crew member with a linked Staff sign-in. If none is available, open Staff Work → Crew account links first. Set a due date and priority if needed, then select Assign work.'))}
      ${step('4', tr('Staff carry out the job'), tr('The job appears in My Work for the assigned Staff member and in Staff Work for managers. Open it to read the instructions, start work, record an update or photo, and submit for review with a completion note.'))}
      ${step('5', tr('Manager reviews'), tr('Open Staff Work → Awaiting review. Read the updates and evidence, then approve or return the job for further work. Approval completes the task; equipment condition must be updated separately if it changes.'))}
      <p class="help-desc">${tr("The Assign work window inside Staff Work assigns existing tasks. Start a new equipment job from the equipment record. Check Existing equipment work before creating the same job again.")}</p>
      <div class="help-divider"></div>

      <div class="help-section-title">${tr("What can you track?")}</div>

      <div class="help-cat-grid">
        ${[
          'Engine', 'Generator', 'Navigation', 'Electronics', 'Safety', 'Galley',
          'HVAC', 'Refrigeration', 'Deck', 'Rigging', 'Electrical - Battery', 'Plumbing - Pumps'
        ].map(type => `<div class="help-cat">${tr(type)}</div>`).join('')}
      </div>

      <div class="help-divider"></div>

      <div class="help-section-title">${tr("How to add equipment?")}</div>

      ${step('1', `${tr('Type')} / ${tr('Manufacturer')}`, copy.required)}
      ${step('2', tr('Status'), copy.optional)}
      ${step('3', tr('Notes'), copy.notes)}

      <div class="help-divider"></div>

      <div class="help-section-title">${tr("💡 Pro Tips")}</div>
      <div class="help-tips">
        <div>• ${copy.photo}</div>
        <div>• ${copy.condition}</div>
      </div>

      <div class="help-footer">${tr("Need help? support@marinacontrol.co.uk")}</div>
    </div>

    <div class="help-actions">
      <button type="button" class="help-gotit" id="eqHelpGotIt">${tr("Got it")}</button>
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
  dialog.querySelector('#eqHelpGotIt').addEventListener('click', close);
}

function step(num, title, body) {
  return `
    <div class="help-step">
      <div class="help-step-num">${num}</div>
      <div class="help-step-text"><b>${title}</b> — ${body}</div>
    </div>
  `;
}