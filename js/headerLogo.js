const key = clientId => `marinacontrol.headerLogo.${clientId}`;
const defaultLogo = new URL('../assets/icons/marina_logo.png', import.meta.url).href;
const temporaryLogos = new Map();

export function readHeaderLogo(clientId) {
    const temporary = temporaryLogos.get(key(clientId));
    if (temporary) return temporary;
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
    const cacheKey = key(clientId);
    try {
        localStorage.setItem(cacheKey, JSON.stringify(value));
        temporaryLogos.delete(cacheKey);
        return true;
    } catch {
        // Storage quota or privacy settings must not block the admin upload.
        temporaryLogos.set(cacheKey, value);
        return false;
    }
}

const isWordmark = image => image.naturalWidth >= 2 * image.naturalHeight;

// Crop transparent margins on wide uploads after downsampling.
function trimWordmark(canvas) {
  const { width, height } = canvas;
  const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data;
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] < 128) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left || bottom < top) return canvas;
  left = Math.max(0, left - 2);
  top = Math.max(0, top - 2);
  right = Math.min(width - 1, right + 2);
  bottom = Math.min(height - 1, bottom + 2);
  const cropWidth = right - left + 1;
  const cropHeight = bottom - top + 1;
  if (cropWidth < 2 * cropHeight || (cropWidth === width && cropHeight === height)) return canvas;

  const cropped = document.createElement('canvas');
  cropped.width = cropWidth;
  cropped.height = cropHeight;
  cropped.getContext('2d').drawImage(canvas, left, top, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
  return cropped;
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
    const maxSize = isWordmark(image) ? 640 : 256;
    const scale = Math.min(1, maxSize / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return (isWordmark(image) ? trimWordmark(canvas) : canvas).toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function addWhiteWordmark(logo, slot, desktop, title = document.getElementById('topbarTitle')?.textContent || '') {
  if (!/\bBand[ae]r Al[ -]Rowdha\b/i.test(title) || !isWordmark(logo)) return;

  const canvas = document.createElement('canvas');
  canvas.width = logo.naturalWidth;
  canvas.height = logo.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(logo, 0, 0);
  // The left 23% is the emblem in the Bandar Al Rowdha artwork.
  ctx.clearRect(0, 0, Math.round(canvas.width * 0.23), canvas.height);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  // A transparent outer corner distinguishes the cutout from a white-backed upload.
  if (pixels.data[(canvas.width - 1) * 4 + 3] > 20) return;
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const whiteText = canvas.toDataURL('image/png');

  const overlay = document.createElement('img');
  overlay.className = 'topbar-white-wordmark';
  overlay.alt = '';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.src = whiteText;
  slot.appendChild(overlay);
  if (desktop) {
    const desktopOverlay = overlay.cloneNode();
    desktopOverlay.classList.add('topbar-desktop-logo');
    desktop.after(desktopOverlay);
  }
}

export function renderHeaderLogo(clientId) {
  const { image, enabled } = readHeaderLogo(clientId);
  const custom = enabled ? image : '';
  const desktop = document.querySelector('#btnTopMenu .topbar-desktop-logo');
  const slot = document.getElementById('topbarLogo');
  if (!slot) {
    if (desktop) desktop.src = custom || defaultLogo;
    return;
  }
  if (custom && slot.firstElementChild?.src === custom) return;

  desktop?.parentElement.querySelector('.topbar-white-wordmark')?.remove();
  const header = slot.closest('#topbar');
  header?.classList.remove('has-marina-wordmark');
  slot.classList.remove('has-marina-header-logo');
  if (desktop && desktop.src !== defaultLogo) desktop.src = defaultLogo;
  if (!custom) {
    slot.replaceChildren();
    return;
  }

  const logo = document.createElement('img');
  logo.alt = '';
  logo.addEventListener('load', () => {
    if (slot.firstElementChild !== logo) return;
    header?.classList.toggle('has-marina-wordmark', isWordmark(logo));
    slot.classList.add('has-marina-header-logo');
    const desktopLogo = document.querySelector('#btnTopMenu .topbar-desktop-logo');
    if (desktopLogo) desktopLogo.src = custom;
    addWhiteWordmark(logo, slot, desktopLogo);
  }, { once: true });
  logo.addEventListener('error', () => {
    if (slot.firstElementChild === logo) logo.remove();
  }, { once: true });
  slot.replaceChildren(logo);
  logo.src = custom;
}

// Older LIST responses have no branding. Bind only a server-confirmed marina
// to this particular link. Never retain the token or any member details.
async function linkBrandKey(token) {
    const bytes = new TextEncoder().encode('portal-brand:' + token);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return 'marinacontrol.linkBrand.' + Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function rememberLinkBrand(token, clientId, name, expiresAt) {
    if (!Number.isSafeInteger(clientId) || clientId <= 0 || !name) return;
    try {
        const key = await linkBrandKey(token);
        localStorage.setItem(key, JSON.stringify({clientId, name, expiresAt}));
    } catch {
        // Private browsing may disallow local storage.
    }
}

export async function previousLinkBrand(token) {
    try {
        const key = await linkBrandKey(token);
        const saved = JSON.parse(localStorage.getItem(key));
        if (saved?.expiresAt > Date.now() && Number.isSafeInteger(saved.clientId) && saved.clientId > 0) {
            return saved;
        }
        if (saved) localStorage.removeItem(key);
    } catch {
        // No trusted link-specific hint is available.
    }
    return null;
}

export function displayBrand(branding) {
    const image = document.getElementById('memberLogo');
    const fallback = './assets/icons/marina_logo.png';
    const slot = image.parentElement;
    const label = document.getElementById('memberMarina');
    const name = branding?.name || 'MarinaControl';
    const local = branding?.clientId && !branding.configured ? readHeaderLogo(branding.clientId) : null;
    const custom = branding?.logo || (local?.enabled && local.image);
    slot.querySelector('.topbar-white-wordmark')?.remove();
    label.textContent = name;
    image.onload = () => {
        if (image.src.startsWith('data:image/png;base64,')) {
            addWhiteWordmark(image, slot, null, name);
        }
    };
    image.onerror = () => {
        image.onerror = null;
        image.src = fallback;
    };
    image.src = custom && custom.startsWith('data:image/png;base64,') ? custom : fallback;
}
