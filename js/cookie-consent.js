(function () {
  const KEY = "mc_cookie_consent_v1";
  const GA_ID = "G-1QRVFXM7VF";

  const style = document.createElement("style");
  style.textContent = `
    .mc-consent-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.6); display: flex; align-items: flex-end; justify-content: center; z-index: 99999; padding: 16px; }
    .mc-consent { width: 100%; max-width: 560px; background: #10161d; color: #f1f3f5; border: 1px solid #303a46; border-radius: 12px; padding: 20px; font-family: inherit; box-shadow: 0 20px 60px rgba(0,0,0,.6); }
    .mc-consent h2 { margin: 0 0 8px; font-size: 1.1rem; font-weight: 700; }
    .mc-consent p { margin: 0 0 14px; font-size: .85rem; color: #aeb6c1; line-height: 1.5; }
    .mc-consent-row { display: flex; align-items: flex-start; gap: 12px; padding: 12px 0; border-top: 1px solid #222a34; }
    .mc-consent-row input[type="checkbox"] { width: 18px; height: 18px; margin-top: 2px; accent-color: #369eff; }
    .mc-consent-row label { flex: 1; font-size: .85rem; }
    .mc-consent-row label strong { display: block; font-weight: 700; margin-bottom: 2px; }
    .mc-consent-row label span { color: #aeb6c1; font-size: .78rem; }
    .mc-consent-actions { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 16px; }
    .mc-consent-actions button { min-height: 44px; padding: 8px 10px; border-radius: 8px; border: 1px solid #303a46; background: #1c222a; color: #f1f3f5; font: inherit; font-weight: 700; font-size: .82rem; cursor: pointer; }
    .mc-consent-actions button:hover { background: #222a34; }
    .mc-consent-actions button.primary { background: #369eff; color: #07131e; border-color: #369eff; }
.mc-cookie-fab { position: fixed; left: calc(var(--mc-sidebar-width, 252px) + 18px); bottom: calc(14px + env(safe-area-inset-bottom)); z-index: 9998; width: 54px; height: 54px; display: grid; place-items: center; border-radius: 50%; border: 2px solid #ffffff; background: #042232; color: #ffffff; cursor: pointer; box-shadow: 0 3px 14px #031c3540; }
.mc-cookie-fab:hover { background: #06314a; }
.mc-cookie-fab svg { width: 32px; height: 32px; display: block; }
    .mc-cookie-fab:hover { background: #1c222a; }
    @media (max-width: 520px) { .mc-consent-actions { grid-template-columns: 1fr; } }
  `;
  document.head.appendChild(style);

  function loadAnalytics() {
    if (window.__mcGaLoaded) return;
    window.__mcGaLoaded = true;
    document.querySelectorAll('script[type="text/plain"][data-consent="analytics"]').forEach(function (s) {
      const n = document.createElement("script");
      n.src = s.src; n.async = true;
      document.head.appendChild(n);
    });
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", GA_ID, { anonymize_ip: true });
  }

  function getPrefs() {
    try { return JSON.parse(localStorage.getItem(KEY)) || null; }
    catch { return null; }
  }

  function save(prefs) {
    localStorage.setItem(KEY, JSON.stringify(prefs));
    if (prefs.analytics) loadAnalytics();
    closeDialog();
  }

  let dialogEl = null;
  function closeDialog() {
    if (dialogEl && dialogEl.parentNode) dialogEl.parentNode.removeChild(dialogEl);
    dialogEl = null;
  }

  function openDialog(current) {
    closeDialog();
    const analyticsOn = !!(current && current.analytics);
    const wrap = document.createElement("div");
    wrap.className = "mc-consent-backdrop";
    wrap.innerHTML = `
      <div class="mc-consent" role="dialog" aria-modal="true" aria-labelledby="mcConsentTitle">
        <h2 id="mcConsentTitle">Cookie settings</h2>
        <p>We use strictly necessary cookies to run this site. With your consent, we also use Google Analytics to understand how visitors use it. You can change or withdraw your choice at any time using the cookie icon at the bottom-left of the page.</p>
        <div class="mc-consent-row">
          <input type="checkbox" id="mcConsentNecessary" checked disabled>
          <label for="mcConsentNecessary"><strong>Necessary</strong><span>Required for core site functionality. Always on.</span></label>
        </div>
        <div class="mc-consent-row">
          <input type="checkbox" id="mcConsentAnalytics" ${analyticsOn ? "checked" : ""}>
          <label for="mcConsentAnalytics"><strong>Statistics</strong><span>Google Analytics — anonymous traffic measurement.</span></label>
        </div>
        <div class="mc-consent-actions">
          <button type="button" data-act="save" class="mc-button">Save preferences</button>
          <button type="button" data-act="accept" class="primary mc-button mc-button--primary">Accept all</button>
          <button type="button" data-act="reject" class="mc-button">Reject all</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    dialogEl = wrap;

    wrap.querySelector('[data-act="save"]').addEventListener("click", function () {
      save({ necessary: true, analytics: wrap.querySelector("#mcConsentAnalytics").checked });
    });
    wrap.querySelector('[data-act="accept"]').addEventListener("click", function () {
      save({ necessary: true, analytics: true });
    });
    wrap.querySelector('[data-act="reject"]').addEventListener("click", function () {
      save({ necessary: true, analytics: false });
    });
  }

  function addFloatingIcon() {
    if (document.querySelector(".mc-cookie-fab")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mc-cookie-fab";
    btn.setAttribute("aria-label", "Cookie settings");
    btn.setAttribute("title", "Cookie settings");
    btn.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5"/>
      <circle cx="8.5" cy="15.5" r="1" fill="currentColor" stroke="none"/>
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>
      <circle cx="15.5" cy="14.5" r="1" fill="currentColor" stroke="none"/>
    </svg>`;
    btn.addEventListener("click", function () { openDialog(getPrefs()); });
    document.body.appendChild(btn);
  }

  function init() {
    const prefs = getPrefs();
    if (!prefs) {
      openDialog(null);
    } else if (prefs.analytics) {
      loadAnalytics();
    }
    document.querySelectorAll("[data-cookie-settings]").forEach(function (el) {
      el.addEventListener("click", function (e) {
        e.preventDefault();
        openDialog(getPrefs());
      });
    });
    addFloatingIcon();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  window.mcOpenCookieSettings = function () { openDialog(getPrefs()); };
})();
