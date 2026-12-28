// Garage screen, buttons and everything written on top of the picture.
import { PAINTS } from './cars.js';
const $ = id => document.getElementById(id);
export const INFO = {
  golf: { tab: 'Golf GTI', maker: 'Volkswagen', name: 'Golf GTI', mark: 'Mk 8.5', fig: [['265', 'PS'], ['370', 'Nm'], ['5.9', 's'], ['250', 'km/h'], ['1,455', 'kg'], ['Front', '7 gears']] },
  rs6: { tab: 'RS 6 Avant', maker: 'Audi', name: 'RS 6 Avant', mark: 'performance', fig: [['630', 'PS'], ['850', 'Nm'], ['3.4', 's'], ['305', 'km/h'], ['2,090', 'kg'], ['All four', '8 gears']] },
  gt3: { tab: '911 GT3', maker: 'Porsche', name: '911 GT3', mark: '991.2', fig: [['500', 'PS'], ['460', 'Nm'], ['3.4', 's'], ['318', 'km/h'], ['1,430', 'kg'], ['Rear', '7 gears']] },
};
const LABEL = ['Power', 'Torque', '0–100 km/h', 'Top speed', 'Weight', 'Drive'];
// ---------------------------------------------------------------- what the phone remembers
export const saved = { car: 'golf', paint: { golf: 0, rs6: 0, gt3: 0 }, cam: 0, tilt: false, sound: true };
try { const s = JSON.parse(localStorage.getItem('prague-drive')); if (s) { for (const k of ['cam', 'tilt', 'sound']) if (typeof s[k] === typeof saved[k]) saved[k] = s[k]; if (INFO[s.car]) saved.car = s.car; for (const k in INFO) if (PAINTS[k][s.paint?.[k]]) saved.paint[k] = s.paint[k]; } } catch { /* private browsing */ }
export const save = () => { try { localStorage.setItem('prague-drive', JSON.stringify(saved)); } catch { /* private browsing */ } };

/** cb: pick(car, paint) when something else is chosen, drive() for the big button */
export function initGarage(cb) {
  const settings = $('settings');
  $('g-settings').onclick = () => settings.showModal();
  $('settings-close').onclick = () => settings.close();
  const tabs = $('g-tabs'), paints = $('g-paints'), fig = $('g-fig');
  for (const id in INFO) { const b = document.createElement('button'); b.textContent = INFO[id].tab; b.dataset.id = id; b.onclick = () => { if (saved.car === id) return; saved.car = id; save(); show(); cb.pick(id, saved.paint[id]); }; tabs.append(b); }
  const show = () => {
    const id = saved.car, I = INFO[id]; $('g-maker').textContent = I.maker; $('g-name').textContent = I.name; $('g-mark').textContent = I.mark; for (const b of tabs.children) b.setAttribute('aria-pressed', b.dataset.id === id);
    fig.replaceChildren(...I.fig.map(([v, u], i) => { const d = document.createElement('div'), t = document.createElement('dt'), e = document.createElement('dd'), s = document.createElement('small'); t.textContent = LABEL[i]; e.textContent = v; s.textContent = u; e.append(s); d.append(t, e); return d; }));
    paints.replaceChildren(...PAINTS[id].map((p, i) => { const b = document.createElement('button'), s = document.createElement('i'); s.style.setProperty('--c', p.show); b.append(s, p.name); b.setAttribute('aria-pressed', saved.paint[id] === i); b.onclick = () => { saved.paint[id] = i; save(); show(); cb.pick(id, i); }; return b; }));
  };
  $('g-drive').onclick = () => cb.drive(); show(); return { show(v) { $('garage').hidden = !v; if (v) show(); } };
}
/** a button that shows whether something is on */
export const toggle = (id, on) => { $(id).setAttribute('aria-pressed', on); };
let noteT = 0;
export function note(text, sec = 3) { const n = $('note'); n.textContent = text; n.classList.add('on'); clearTimeout(noteT); noteT = setTimeout(() => n.classList.remove('on'), sec * 1000); }
