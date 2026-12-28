const measurementId = 'G-HXM22WWPKP';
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
window[disableKey] = true;

function hasPermission() {
  try {
    return sessionStorage.getItem(vetoKey) === null && localStorage.getItem(preferenceKey) === 'granted';
  } catch {
    return false;
  }
}

function enableAnalytics() {
  if (active) return;
  active = true;
  window[disableKey] = false;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };

  if (!tagStarted) window.gtag('consent', 'default', denied);
  window.gtag('consent', 'update', { ...denied, analytics_storage: 'granted' });
  if (tagStarted) return;

  tagStarted = true;
  window.gtag('js', new Date());
  window.gtag('config', measurementId, { anonymize_ip: true });
  const tag = document.createElement('script');
  tag.async = true;
  tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  document.head.appendChild(tag);
}

function disableAnalytics() {
  active = false;
  window[disableKey] = true;
  for (const name of ['_ga', `_ga_${measurementId.slice(2)}`]) {
    const cookie = `${name}=; Max-Age=0; Path=/`;
    try {
      document.cookie = cookie;
      document.cookie = `${cookie}; Domain=baishajialighthouse.com`;
    } catch { /* Browser storage restrictions must not interrupt opt-out. */ }
  }
}

function updateControls(failed = false) {
  if (!allowButton || !denyButton || !statusMessage) return;
  allowButton.setAttribute('aria-pressed', String(active));
  denyButton.textContent = active ? denyButton.dataset.withdraw : denyButton.dataset.decline;
  statusMessage.textContent = failed ? statusMessage.dataset.failed : active ? statusMessage.dataset.on : statusMessage.dataset.off;
}

function saveDenial() {
  try { sessionStorage.setItem(vetoKey, 'denied'); } catch { /* Keep the tag disabled in this document. */ }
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
  return saved;
}

function synchronize() {
  if (hasPermission()) {
    enableAnalytics();
  } else if (active) {
    disableAnalytics();
    // Unload Google’s executed code as well as disabling subsequent collection.
    location.reload();
  }
  updateControls();
}

synchronize();

window.addEventListener('storage', (event) => {
  if (event.key === preferenceKey || event.key === null) synchronize();
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) synchronize();
});

if (allowButton && denyButton && statusMessage) {
  controls.hidden = false;

  allowButton.addEventListener('click', () => {
    if (active) return;
    let granted = false;
    try {
      sessionStorage.removeItem(vetoKey);
      localStorage.setItem(preferenceKey, 'granted');
      granted = hasPermission();
    } catch {
      // Leave analytics off if the new permission cannot be saved and verified.
    }
    if (granted) {
      enableAnalytics();
      updateControls();
    } else {
      disableAnalytics();
      saveDenial();
      updateControls(true);
    }
  });

  denyButton.addEventListener('click', () => {
    const wasActive = active;
    disableAnalytics();
    const saved = saveDenial();
    updateControls(!saved);
    if (wasActive && saved) location.reload();
  });

}
