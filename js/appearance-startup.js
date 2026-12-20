// Use the destination marina's saved theme before the first render.
try {
  const key = 'marinacontrol.nextAppearance';
  const appearance = sessionStorage.getItem(key) ??
    sessionStorage.getItem('marinacontrol.lastAppliedAppearance');
  sessionStorage.removeItem(key);
  if (['dark', 'light', 'ocean'].includes(appearance)) {
    document.documentElement.dataset.appearance = appearance;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',
      { dark: '#151A20', light: '#F3F6FA', ocean: '#102F50' }[appearance]);
  }
} catch {
  // Startup also works when browser storage is blocked.
}
