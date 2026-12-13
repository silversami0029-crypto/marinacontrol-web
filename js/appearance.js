const storageKey = (uid, marinaId) => `marinacontrol.appearance.${uid}.${marinaId}`;

export function readAppearance(uid, marinaId) {
  if (!uid || !(Number(marinaId) > 0)) return 'dark';
  try {
    return localStorage.getItem(storageKey(uid, marinaId)) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveAppearance(uid, marinaId, appearance) {
  if (!uid || !(Number(marinaId) > 0) || !['dark', 'light'].includes(appearance)) return false;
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
    document.documentElement.dataset.appearance === 'light' ? '#F3F6FA' : '#151A20');
}
