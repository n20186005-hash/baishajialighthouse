const measurementId = 'G-HXM22WWPKP';
const productionOrigins = new Set(['https://baishajialighthouse.com', 'https://www.baishajialighthouse.com']);
const isProductionOrigin = productionOrigins.has(location.origin);
const disableKey = `ga-disable-${measurementId}`;
const preferenceKey = 'baishajia-analytics-v1';
const vetoKey = `${preferenceKey}-veto`;
const denied = { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };

const controls = document.getElementById('analytics-preferences-controls');
const allowButton = controls?.querySelector('[data-analytics-allow]');
const denyButton = controls?.querySelector('[data-analytics-deny]');
const statusMessage = controls?.querySelector('[data-analytics-status]');
let tagStarted = false;
let active = false;
let volatileVeto = false;
let preferenceError = null;
window[disableKey] = true;

function hasPermission() {
  if (!isProductionOrigin || volatileVeto) return false;
  try {
    return sessionStorage.getItem(vetoKey) === null && localStorage.getItem(preferenceKey) === 'granted';
  } catch {
    return false;
  }
}

function enableAnalytics() {
  if (active || !hasPermission()) return;
  active = true;
  window[disableKey] = false;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };

  if (!tagStarted) window.gtag('consent', 'default', denied);
  window.gtag('consent', 'update', { ...denied, analytics_storage: 'granted' });
  if (tagStarted) return;

  tagStarted = true;
  window.gtag('js', new Date());
  window.gtag('config', measurementId, { anonymize_ip: true, allow_google_signals: false, allow_ad_personalization_signals: false });
  const tag = document.createElement('script');
  tag.async = true;
  tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  document.head.appendChild(tag);
}

function disableAnalytics() {
  const wasActive = active;
  active = false;
  window[disableKey] = true;
  if (wasActive) window.gtag('consent', 'update', denied);
  let visibleCookies;
  try {
    visibleCookies = new Set(document.cookie.split(';').map((entry) => entry.trim().split('=')[0]));
  } catch {
    return;
  }
  for (const name of ['_ga', `_ga_${measurementId.slice(2)}`]) {
    if (!visibleCookies.has(name)) continue;
    const cookie = `${name}=; Max-Age=0; Path=/`;
    try {
      document.cookie = cookie;
      document.cookie = `${cookie}; Domain=baishajialighthouse.com`;
    } catch { /* Browser storage restrictions must not interrupt opt-out. */ }
  }
}

function updateControls() {
  if (!allowButton || !denyButton || !statusMessage) return;
  allowButton.setAttribute('aria-pressed', String(active));
  denyButton.textContent = active ? denyButton.dataset.withdraw : denyButton.dataset.decline;
  const state = !isProductionOrigin ? 'preview' : preferenceError ?? (active ? 'on' : 'off');
  statusMessage.textContent = statusMessage.dataset[state];
}

function saveDenial() {
  let sessionSaved = false;
  try {
    sessionStorage.setItem(vetoKey, 'denied');
    sessionSaved = sessionStorage.getItem(vetoKey) === 'denied';
  } catch { /* The in-memory veto still protects the current page. */ }
  let saved = false;
  try {
    localStorage.setItem(preferenceKey, 'denied');
    saved = localStorage.getItem(preferenceKey) === 'denied';
  } catch { /* Try removing a previously stored grant. */ }
  if (!saved) {
    try {
      localStorage.removeItem(preferenceKey);
      saved = localStorage.getItem(preferenceKey) === null;
    } catch { /* Keep the session veto where storage permits. */ }
  }
  if (saved) {
    try { sessionStorage.removeItem(vetoKey); } catch { /* The persisted denial remains authoritative. */ }
  }
  return { saved, sessionSaved };
}

function synchronize() {
  if (hasPermission()) {
    enableAnalytics();
  } else if (active) {
    disableAnalytics();
  }
  updateControls();
}

synchronize();

window.addEventListener('storage', (event) => {
  if (event.key === preferenceKey || event.key === null) synchronize();
});
window.addEventListener('pageshow', () => {
  synchronize();
});

if (allowButton && denyButton && statusMessage) {
  controls.hidden = false;
  allowButton.disabled = !isProductionOrigin;
  denyButton.disabled = !isProductionOrigin;

  allowButton.addEventListener('click', () => {
    if (!isProductionOrigin || active) return;
    let granted = false;
    try {
      sessionStorage.removeItem(vetoKey);
      if (sessionStorage.getItem(vetoKey) === null) {
        localStorage.setItem(preferenceKey, 'granted');
        granted = localStorage.getItem(preferenceKey) === 'granted';
      }
    } catch {
      // Leave analytics off if the new permission cannot be saved and verified.
    }
    if (granted) {
      volatileVeto = false;
      preferenceError = null;
      synchronize();
    } else {
      volatileVeto = true;
      disableAnalytics();
      const { saved, sessionSaved } = saveDenial();
      preferenceError = saved ? 'allowFailed' : sessionSaved ? 'sessionOnly' : 'reloadRisk';
      updateControls();
    }
  });

  denyButton.addEventListener('click', () => {
    if (!isProductionOrigin) return;
    volatileVeto = true;
    disableAnalytics();
    const { saved, sessionSaved } = saveDenial();
    preferenceError = saved ? null : sessionSaved ? 'sessionOnly' : 'reloadRisk';
    updateControls();
  });

}
