// Vicina ↔ Vicina Extra: le due app si aprono a vicenda e si passano le informazioni nel link,
// direttamente sul telefono (niente server). Se l'altra app non c'è, la si installa dall'APK su GitHub:
// si apre la schermata di installazione di Android.
import { Capacitor, registerPlugin } from '@capacitor/core';

const NATIVE = Capacitor.isNativePlatform(), ANDROID = Capacitor.getPlatform() === 'android', IOS = Capacitor.getPlatform() === 'ios';
export const SOCIAL = {
  pkg: 'it.vicina.social', scheme: 'vicinasocial://',
  apk: 'https://github.com/conaeduardo4-cmyk/Vicina-Social/releases/latest/download/VicinaSocial.apk',
  web: 'https://vicina.netlify.app/social/'
};
export const VICINA = {
  pkg: 'it.vicina.app', scheme: 'vicina://',
  apk: 'https://github.com/conaeduardo4-cmyk/vicina-app/releases/latest/download/Vicina.apk',
  web: 'https://vicina.netlify.app'
};
const Apk = ANDROID ? registerPlugin('ApkUpdater') : null;
export const XN = ANDROID ? registerPlugin('ExtraNative') : null;
// iPhone: stesso nome, ma solo il Liquid Glass di iOS 26 (scripts/ios/ExtraNative.swift)
export const GN = IOS ? registerPlugin('ExtraNative') : null;
let Launcher = null;
// Attenzione: un plugin di Capacitor non va mai restituito da una funzione async né atteso con await:
// ha un finto «then» e l'attesa non finirebbe mai. Per questo qui si carica e basta, e poi si usa la variabile.
const loadLauncher = async () => { if (!Launcher && NATIVE) { const m = await import('@capacitor/app-launcher'); Launcher = m.AppLauncher; } };

const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } } };

// dati in un link: JSON in base64 «da URL»
// (UTF-8 → base64 con - e _ al posto di + e /, senza =: lo stesso formato che usa Vicina)
export const pack = o => {
  const bytes = new TextEncoder().encode(JSON.stringify(o));
  let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const unpack = s => {
  try {
    const b = String(s).replace(/-/g, '+').replace(/_/g, '/'), bin = atob(b + '='.repeat((4 - b.length % 4) % 4));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
  } catch { return null; }
};

// quello che Vicina ci ha mandato l'ultima volta
export const fromVicina = () => { try { return JSON.parse(ls.get('vicina:info') || 'null'); } catch { return null; } };
export const saveFromVicina = d => { if (d && typeof d === 'object') ls.set('vicina:info', JSON.stringify({ ...d, got: Date.now() })); };

export async function installed() {
  // iPhone: si chiede al sistema se qualcuno risponde ai link vicina:// (dichiarato in Info.plist)
  if (IOS) { try { await loadLauncher(); return !!(await Launcher.canOpenUrl({ url: VICINA.scheme })).value; } catch { return false; } }
  if (!ANDROID) return false;
  try { return !!(await XN.installed({ pkg: VICINA.pkg })).value; } catch { /* plugin vecchio: sotto */ }
  try { await loadLauncher(); return !!(await Launcher.canOpenUrl({ url: VICINA.pkg })).value; } catch { return false; }
}

// Vicina Social c'è? (Android: pacchetto; iPhone: link vicinasocial:// dichiarato in Info.plist)
export async function socialInstalled() {
  if (IOS) { try { await loadLauncher(); return !!(await Launcher.canOpenUrl({ url: SOCIAL.scheme })).value; } catch { return false; } }
  if (!ANDROID) return false;
  try { return !!(await XN.installed({ pkg: SOCIAL.pkg })).value; } catch { /* sotto */ }
  try { await loadLauncher(); return !!(await Launcher.canOpenUrl({ url: SOCIAL.pkg })).value; } catch { return false; }
}
export async function openSocial(path = 'feed') {
  const url = SOCIAL.scheme + path;
  if (XN) { try { await XN.openApp({ pkg: SOCIAL.pkg, url }); return true; } catch { /* sotto */ } }
  try { await loadLauncher(); const r = await Launcher.openUrl({ url }); if (!r || r.completed !== false) return true; } catch { /* */ }
  return false;
}
export async function installSocial(onProgress) {
  if (!Apk) { window.open(SOCIAL.web, '_blank'); return 'web'; }
  const info = await Apk.info().catch(() => ({ canInstall: true }));
  if (info.canInstall === false) { await Apk.openInstallSettings().catch(() => {}); return 'settings'; }
  const h = await Apk.addListener('progress', e => onProgress?.(e.percent));
  try { await Apk.downloadAndInstall({ url: SOCIAL.apk, name: 'vicina-social.apk' }); return 'ok'; }
  finally { h.remove(); }
}

// apre Vicina su una sezione (sos, walk, siren, extra…) passando le nostre informazioni
export async function openVicina(path = 'extra', data) {
  const url = VICINA.scheme + path + (data ? (path.includes('?') ? '&' : '?') + 'd=' + pack(data) : '');
  if (XN) { try { await XN.openApp({ pkg: VICINA.pkg, url }); return true; } catch { /* sotto */ } }
  try { await loadLauncher(); } catch { /* */ }
  if (Launcher) {
    try { const r = await Launcher.openUrl({ url }); if (!r || r.completed !== false) return true; } catch { /* sotto */ }
    if (ANDROID) { try { await Launcher.openUrl({ url: VICINA.pkg }); return true; } catch { /* */ } }
  }
  return false;
}

// installa Vicina: scarica l'APK dall'ultima release su GitHub e apre l'installer di Android
export async function installVicina(onProgress) {
  if (!Apk) { window.open(VICINA.web, '_blank'); return 'web'; }
  const info = await Apk.info().catch(() => ({ canInstall: true }));
  if (info.canInstall === false) { await Apk.openInstallSettings().catch(() => {}); return 'settings'; }
  const h = await Apk.addListener('progress', e => onProgress?.(e.percent));
  try { await Apk.downloadAndInstall({ url: VICINA.apk, name: 'vicina.apk' }); return 'ok'; }
  finally { h.remove(); }
}

// link in arrivo: vicinaextra://luoghi/antiviolenza?d=…
export function parseLink(url) {
  const m = /^vicinaextra:\/\/([^?#]*)(?:\?([^#]*))?/i.exec(url || ''); if (!m) return null;
  const parts = m[1].split('/').filter(Boolean), q = new URLSearchParams(m[2] || '');
  let arg = parts[1] || ''; try { arg = decodeURIComponent(arg); } catch { /* link scritto male: lo teniamo com'è */ }
  return { route: parts[0] || 'home', arg, q, data: q.get('d') ? unpack(q.get('d')) : null };
}
export async function onLink(cb) {
  if (!NATIVE) {   // prova nel browser: #vx=luoghi/consultori
    const h = () => { const m = location.hash.match(/vx=([^&]+)/); if (m) { cb('vicinaextra://' + decodeURIComponent(m[1])); history.replaceState(null, '', location.pathname); } };
    addEventListener('hashchange', h); setTimeout(h, 600); return;
  }
  try {
    const { App } = await import('@capacitor/app');
    App.addListener('appUrlOpen', e => cb(e.url));
    const l = await App.getLaunchUrl(); if (l?.url) cb(l.url);
  } catch { /* */ }
}
