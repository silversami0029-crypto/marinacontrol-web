const key = clientId => `marinacontrol.headerLogo.${clientId}`;
const defaultLogo = new URL('../assets/icons/marina_logo.png', import.meta.url).href;

export function readHeaderLogo(clientId) {
  try {
    const value = JSON.parse(localStorage.getItem(key(clientId)));
    if (typeof value?.image === 'string' && value.image.startsWith('data:image/png;base64,')) {
      return { image: value.image, enabled: value.enabled === true };
    }
  } catch {
    // If browser storage is unavailable, the header can still show its default.
  }
  return { image: '', enabled: false };
}

export function saveHeaderLogo(clientId, value) {
  localStorage.setItem(key(clientId), JSON.stringify(value));
}

export async function readLogoFile(file) {
  if (!file || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)
      || file.size > 5 * 1024 * 1024) {
    throw new Error('Choose a PNG, JPEG or WebP image up to 5 MB.');
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 256 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function renderHeaderLogo(clientId) {
  const { image, enabled } = readHeaderLogo(clientId);
  const custom = enabled ? image : '';
  const desktop = document.querySelector('#btnTopMenu .topbar-desktop-logo');
  if (desktop && desktop.src !== (custom || defaultLogo)) desktop.src = custom || defaultLogo;

  const slot = document.getElementById('topbarLogo');
  if (!slot) return;
  slot.classList.toggle('has-marina-header-logo', Boolean(custom));
  if (!custom) {
    slot.replaceChildren();
    return;
  }
  if (slot.firstElementChild?.src === custom) return;
  const logo = document.createElement('img');
  logo.src = custom;
  logo.alt = '';
  logo.addEventListener('error', () => {
    slot.classList.remove('has-marina-header-logo');
    logo.remove();
    if (desktop?.src === custom) desktop.src = defaultLogo;
  }, { once: true });
  slot.replaceChildren(logo);
}
