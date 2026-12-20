const storageKey = (uid, marinaId) => `marinacontrol.appearance.${uid}.${marinaId}`;

export function readAppearance(uid, marinaId) {
  if (!uid || !(Number(marinaId) > 0)) return 'dark';
  try {
    const saved = localStorage.getItem(storageKey(uid, marinaId));
    return ['light', 'ocean'].includes(saved) ? saved : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveAppearance(uid, marinaId, appearance) {
  if (!uid || !(Number(marinaId) > 0) || !['dark', 'light', 'ocean'].includes(appearance)) return false;
  try {
    localStorage.setItem(storageKey(uid, marinaId), appearance);
    return true;
  } catch {
    return false;
  }
}

export function applyAppearance(uid, marinaId) {
  const appearance = readAppearance(uid, marinaId);
  document.documentElement.dataset.appearance = appearance;
  try {
    const key = 'marinacontrol.lastAppliedAppearance';
    if (uid && Number(marinaId) > 0) sessionStorage.setItem(key, appearance);
    else sessionStorage.removeItem(key);
  } catch {
    // The current page still uses the saved marina appearance.
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',
    { dark: '#151A20', light: '#F3F6FA', ocean: '#102F50' }[appearance]);
}
