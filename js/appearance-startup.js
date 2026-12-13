// Use the destination marina's saved theme before the first render.
try {
  const key = 'marinacontrol.nextAppearance';
  const appearance = sessionStorage.getItem(key) ??
    sessionStorage.getItem('marinacontrol.lastAppliedAppearance');
  sessionStorage.removeItem(key);
  if (appearance === 'light' || appearance === 'dark') {
    document.documentElement.dataset.appearance = appearance;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',
      appearance === 'light' ? '#F3F6FA' : '#151A20');
  }
} catch {
  // Startup also works when browser storage is blocked.
}
