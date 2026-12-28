/* Exposure Lab: the camera back. Builds the viewfinder, controls and live readouts for one lesson. */
(function () {
  'use strict';
  const Lab = (window.Lab = window.Lab || {});
  const S = Lab.scale, sq = Math.sqrt;

  const h = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const k in attrs || {}) { const v = attrs[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v === true ? '' : v); }
    e.append(...kids.flat().filter(k => k != null)); return e;
  };
  Lab.h = h;
  const signed = v => (Math.abs(v) < 0.05 ? '0' : (v > 0 ? '+' : '−') + Math.abs(v).toFixed(1));
  const thirds = i => { if (!i) return '0'; const a = Math.abs(i), w = Math.floor(a / 3), f = ['', '⅓', '⅔'][a % 3]; return (i > 0 ? '+' : '−') + (w || !f ? w : '') + f; };
  const metres = d => !isFinite(d) || d >= 400 ? '∞' : d < 1 ? Math.round(d * 100) + ' cm' : d < 10 ? d.toFixed(1) + ' m' : Math.round(d) + ' m';
  Lab.fmt = { signed, thirds, metres };

  const FLASH = [0, 1 / 64, 1 / 32, 1 / 16, 1 / 8, 1 / 4, 1 / 2, 1], FLASH_L = ['Off', '1/64', '1/32', '1/16', '1/8', '1/4', '1/2', 'Full'];
  const ILLUM = { candle: ['Candle', 1900, 0], tungsten: ['Bulb', 3000, 0], tube: ['Office tube', 4100, .14], sun: ['Midday sun', 5500, 0], shade: ['Open shade', 8000, 0] };
  Lab.ILLUM = ILLUM;

  /* ---------- controls: each knows how to show and change one part of the state ---------- */
  const nMax = S.F_LABEL.length - 1;
  const C = {
    // Every exposure slider runs dark to bright, left to right.
    ap: { label: 'Aperture', min: 0, max: nMax, get: s => nMax - s.ap, set: (s, v) => { s.ap = nMax - v; }, text: s => 'f/' + S.F_LABEL[s.ap], ends: ['small hole', 'wide open'], iris: true, stops: true },
    sh: { label: 'Shutter speed', min: 0, max: 54, get: s => 54 - s.sh, set: (s, v) => { s.sh = 54 - v; }, text: s => S.T_LABEL[s.sh], ends: ['short', 'long'], stops: true },
    iso: { label: 'ISO', min: 0, max: 24, get: s => s.iso, set: (s, v) => { s.iso = v; }, text: s => S.I_LABEL[s.iso], ends: ['clean', 'noisy'], stops: true },
    ec: { label: 'Exposure compensation', min: -12, max: 12, get: s => s.ec, set: (s, v) => { s.ec = v; }, text: s => thirds(s.ec) + ' EV', ends: ['darker', 'brighter'], stops: true },
    stops: { label: 'Light reaching the sensor', min: -5, max: 5, get: s => s.stops, set: (s, v) => { s.stops = v; }, text: s => s.stops === 0 ? 'base' : (s.stops > 0 ? '+' : '−') + Math.abs(s.stops) + (Math.abs(s.stops) === 1 ? ' stop' : ' stops'), ends: ['less', 'more'] },
    light: { label: 'Sunlight on the square', min: -18, max: 9, get: s => s.light, set: (s, v) => { s.light = v; }, text: s => s.light === 0 ? 'steady' : thirds(s.light) + ' stops', ends: ['heavy cloud', 'full sun'] },
    f: { label: 'Focal length', min: 0, max: 100, get: s => Math.log(s.f / s.fMin) / Math.log(s.fMax / s.fMin) * 100, set: (s, v) => { s.f = Math.round(s.fMin * Math.pow(s.fMax / s.fMin, v / 100)); }, text: s => s.f + ' mm', ends: ['wide', 'telephoto'] },
    S: { label: 'Focus distance', min: 0, max: 200, get: s => Math.log(Math.min(s.S, 200) / .6) / Math.log(200 / .6) * 200, set: (s, v) => { s.S = v >= 200 ? 1e4 : .6 * Math.pow(200 / .6, v / 200); }, text: s => metres(s.S), ends: ['close', 'infinity'] },
    D: { label: 'Your distance from the subject', min: 0, max: 100, get: s => Math.log(s.D / 1) / Math.log(8) * 100, set: (s, v) => { const old = s.D; s.D = Math.pow(8, v / 100); if (Math.abs(s.S - old) < .05) s.S = s.D; }, text: s => metres(s.D), ends: ['close', 'far'] },
    wb: { label: 'White balance', min: 0, max: 100, get: s => (1e6 / 1900 - 1e6 / s.wb) / (1e6 / 1900 - 1e6 / 12000) * 100, set: (s, v) => { s.wb = Math.round(1e6 / (1e6 / 1900 - v / 100 * (1e6 / 1900 - 1e6 / 12000)) / 50) * 50; }, text: s => s.wb + ' K', ends: ['cools the photo', 'warms the photo'], cls: 'kelvin' },
    tint: { label: 'Tint', min: -20, max: 20, get: s => Math.round(s.tint * 100), set: (s, v) => { s.tint = v / 100; }, text: s => s.tint === 0 ? '0' : s.tint > 0 ? 'magenta ' + Math.round(s.tint * 100) : 'green ' + Math.round(-s.tint * 100), ends: ['adds green', 'adds magenta'], cls: 'tint' },
    roll: { label: 'Camera tilt', min: -80, max: 80, get: s => Math.round(s.roll * 10), set: (s, v) => { s.roll = v / 10; }, text: s => s.roll === 0 ? 'level' : Math.abs(s.roll).toFixed(1) + '° ' + (s.roll > 0 ? 'right' : 'left'), ends: ['left', 'right'] },
    camY: { label: 'Camera height', min: 8, max: 45, get: s => Math.round(s.camY * 10), set: (s, v) => { s.camY = v / 10; }, text: s => s.camY.toFixed(1) + ' m', ends: ['crouch', 'climb'] },
    spacing: { label: 'Stops between frames', min: 1, max: 3, get: s => s.spacing, set: (s, v) => { s.spacing = v; }, text: s => String(s.spacing), ends: ['1', '3'], when: s => s.frames > 1 },
    local: { label: 'Tone-mapping strength', min: 0, max: 100, get: s => s.local * 100, set: (s, v) => { s.local = v / 100; }, text: s => Math.round(s.local * 100) + '%', ends: ['none', 'overcooked'], when: s => s.frames > 1 },
    el: { label: 'Lamp height', min: -30, max: 80, get: s => s.lamp.el, set: (s, v) => { s.lamp.el = v; }, text: s => s.lamp.el + '°', ends: ['below the chin', 'overhead'] },
    dist: { label: 'Lamp distance', min: 5, max: 30, get: s => Math.round(s.lamp.dist * 10), set: (s, v) => { s.lamp.dist = v / 10; }, text: s => s.lamp.dist.toFixed(1) + ' m', ends: ['close', 'far'] },
    size: { label: 'Lamp size', min: 1, max: 15, get: s => Math.round(s.lamp.size * 10), set: (s, v) => { s.lamp.size = v / 10; }, text: s => s.lamp.size < .2 ? 'bare bulb' : Math.round(s.lamp.size * 100) + ' cm softbox', ends: ['small', 'large'] },
    fill: { label: 'Fill light', min: 0, max: 100, get: s => Math.round(s.lamp.fill * 100), set: (s, v) => { s.lamp.fill = v / 100; }, text: s => s.lamp.fill < .01 ? 'none' : Math.round(1 + 1 / s.lamp.fill) + ':1 ratio', ends: ['dramatic', 'gentle'] },
    env: { label: 'Time of day', seg: s => Object.entries(Lab.scenes[s.scene].envs).map(([k, e]) => [k, e.label]), key: 'env' },
    scene: { label: 'Subject', key: 'scene', seg: s => s.scenes },
    support: { label: 'Holding the camera', key: 'support', seg: () => [['hand', 'Handheld'], ['stab', 'Stabilised'], ['tripod', 'Tripod']] },
    mode: { label: 'Mode dial', key: 'mode', seg: () => [['P', 'P'], ['A', 'A'], ['S', 'S'], ['M', 'M']], cls: 'dial' },
    meter: { label: 'Metering pattern', key: 'meter', seg: () => [['matrix', 'Matrix'], ['centre', 'Centre'], ['spot', 'Spot']] },
    nd: { label: 'ND filter', key: 'nd', seg: () => [[0, 'None'], [3, '3 stops'], [6, '6 stops'], [10, '10 stops']] },
    flash: { label: 'Flash power', key: 'flash', seg: () => FLASH_L.map((l, i) => [i, l]) },
    illum: { label: 'Light source', key: 'illum', seg: () => Object.entries(ILLUM).map(([k, v]) => [k, v[0]]) },
    grid: { label: 'Guides', key: 'grid', seg: () => [['', 'Off'], ['thirds', 'Thirds'], ['golden', 'Golden'], ['centre', 'Centre']] },
    frames: { label: 'Frames in the bracket', key: 'frames', seg: () => [[1, 'One'], [3, 'Three'], [5, 'Five']] },
    jpeg: { label: 'File type', key: 'jpeg', seg: () => [[0, 'RAW'], [1, 'JPEG']] },
    view: { label: 'Look at', key: 'studio', seg: () => [[0, 'The square'], [1, 'A face up close']] },
    look: { label: 'Magnify', key: 'look', seg: s => [['', 'Whole photo'], ...s.looks.map(l => [l[0], l[1]])] },
    pan: { label: 'Pan with the rider', key: 'pan', toggle: true }, hold: { label: 'Hold brightness steady', key: 'hold', toggle: true },
    dolly: { label: 'Walk to keep the subject the same size', key: 'dolly', toggle: true }, zebra: { label: 'Clipping warnings', key: 'zebra', toggle: true }, rim: { label: 'Rim light behind the head', key: 'rim', toggle: true },
  };
  for (const [k, l, a, b] of [['exposure', 'Exposure', 'darker', 'brighter'], ['highlights', 'Highlights', 'recover', 'brighten'], ['shadows', 'Shadows', 'deepen', 'lift'], ['contrast', 'Contrast', 'flat', 'punchy'], ['temp', 'Temperature', 'cooler', 'warmer'], ['sat', 'Saturation', 'grey', 'vivid']])
    C['e_' + k] = { label: l, min: -100, max: 100, get: s => Math.round(s.edit[k] / (k === 'exposure' ? 3 : 1) * 100), set: (s, v) => { s.edit[k] = v / 100 * (k === 'exposure' ? 3 : 1); }, text: s => k === 'exposure' ? signed(s.edit[k]) + ' EV' : signed(s.edit[k] * 100).replace('.0', ''), ends: [a, b], small: true };

  /* ---------- small drawings ---------- */
  const iris = N => { // seven blades closing down
    const r = 15.5 * Math.min(1, 1.4 / N) + .6, p = []; for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 - .3; p.push([18 + Math.cos(a) * r * 1.06, 18 + Math.sin(a) * r * 1.06]); }
    const round = N < 1.7; let bl = ''; for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 - .3, b = a + 1.15; bl += `<path d="M${p[i][0].toFixed(1)} ${p[i][1].toFixed(1)}L${(18 + Math.cos(b) * 17).toFixed(1)} ${(18 + Math.sin(b) * 17).toFixed(1)}"/>`; }
    return `<svg viewBox="0 0 36 36" class="iris" aria-hidden="true"><circle cx="18" cy="18" r="17.5" fill="#26272a"/><g stroke="#6d7076" stroke-width=".7">${round ? '' : bl}</g>${round ? `<circle cx="18" cy="18" r="${r.toFixed(1)}" fill="#fdfdf8"/>` : `<polygon points="${p.map(q => q.map(v => v.toFixed(1)).join()).join(' ')}" fill="#fdfdf8"/>`}</svg>`;
  };
  const marksFor = st => {
    if (st.scene === 'market') return [[st.D - 1.5, 'leaves'], [st.D, 'subject'], [st.D + 6.4, 'stalls'], [st.D + 34, 'houses']].filter(m => m[0] > .4);
    if (st.scene === 'coast') return [[2.2, 'starfish rock'], [7.4, 'boulders'], [15, 'surf'], [130, 'lighthouse']];
    if (st.scene === 'street') return [[7, 'rider'], [14, 'houses']];
    return [];
  };
  function drawRuler(el, st, m) {
    const W = Math.max(280, el.clientWidth), x = d => 14 + (W - 40) * Math.log(Math.min(Math.max(d, .5), 300) / .5) / Math.log(600), n = x(m.near), f = isFinite(m.far) ? x(m.far) : W - 6;
    let t = ''; for (const d of [.5, 1, 2, 5, 10, 20, 50, 100]) t += `<path d="M${x(d)} 34v7" stroke="currentColor" opacity=".5"/><text x="${x(d)}" y="54" text-anchor="middle">${d}</text>`;
    let last = -99; const names = marksFor(st).map(([d, l], i) => { const X = x(d), sharp = d >= m.near * .995 && d <= m.far * 1.005, w = l.length * 6.6, up = X - w / 2 < last; last = up ? last : X + w / 2 + 4; const tx = Math.max(w / 2 + 2, Math.min(W - w / 2 - 2, X)); return `<circle cx="${X}" cy="34" r="5" fill="${sharp ? 'var(--ink)' : 'var(--bg)'}" stroke="var(--ink)" stroke-width="1.6"/><text x="${tx}" y="${up ? 9 : 22}" text-anchor="middle" ${sharp ? 'font-weight="600"' : 'opacity=".72"'}>${l}</text>`; }).join('');
    el.innerHTML = `<svg viewBox="0 0 ${W} 60" width="100%" height="60" role="img" aria-label="In focus from ${metres(m.near)} to ${metres(m.far)}"><rect x="${n}" y="27" width="${Math.max(2.5, f - n)}" height="14" fill="var(--p)"/><path d="M14 34H${W - 6}" stroke="currentColor" opacity=".5"/>${t}<text x="${W - 12}" y="54" text-anchor="middle">∞</text>${names}<path d="M${x(st.S)} 24v20" stroke="var(--ink)" stroke-width="2.4"/></svg><p>Sharp from <b>${metres(m.near)}</b> to <b>${metres(m.far)}</b>, focused at <b>${metres(st.S)}</b></p>`;
  }
  function drawHist(cv, H) {
    const r = Math.min(2, devicePixelRatio || 1), W = cv.width = Math.max(200, cv.clientWidth) * r, Q = cv.height = 84 * r, c = cv.getContext('2d'); c.clearRect(0, 0, W, Q);
    let mx = 1; for (const a of H.h) for (let i = 1; i < 63; i++) mx = Math.max(mx, a[i]); mx = Math.max(mx, H.n * .035); c.globalCompositeOperation = 'lighter';
    H.h.forEach((a, k) => { c.fillStyle = ['#d8453c', '#3fa24e', '#3f6fd8'][k]; c.beginPath(); c.moveTo(0, Q); for (let i = 0; i < 64; i++) { const y = Q - Math.min(1, sq(a[i] / mx)) * Q * .96; c.lineTo(i / 64 * W, y); c.lineTo((i + 1) / 64 * W, y); } c.lineTo(W, Q); c.fill(); });
    c.globalCompositeOperation = 'source-over'; c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = r; for (const q of [.25, .5, .75]) { c.beginPath(); c.moveTo(W * q, 0); c.lineTo(W * q, Q); c.stroke(); }
    if (H.hi > .004) { c.fillStyle = '#ff4a3d'; c.fillRect(W - 5 * r, 0, 5 * r, Q); } if (H.lo > .02) { c.fillStyle = '#4d86ff'; c.fillRect(0, 0, 5 * r, Q); }
  }
  /* Lamp position seen from above. Drag the lamp around the head. */
  function lampMap(st, change) {
    const svg = h('div', { class: 'lampmap' }); let drag = false;
    const at = e => { const b = svg.firstChild.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 240 - 120, y = (e.clientY - b.top) / b.height * 210 - 92; st.lamp.az = Math.round(Math.atan2(x, y) * 180 / Math.PI); st.lamp.dist = Math.round(Math.min(3, Math.max(.5, Math.hypot(x, y) / 34)) * 10) / 10; change(); };
    svg.addEventListener('pointerdown', e => { drag = true; svg.setPointerCapture(e.pointerId); at(e); }); svg.addEventListener('pointermove', e => drag && at(e)); for (const t of ['pointerup', 'pointercancel']) svg.addEventListener(t, () => { drag = false; });
    svg.tabIndex = 0; svg.setAttribute('role', 'slider'); svg.setAttribute('aria-label', 'Lamp angle around the head, seen from above'); svg.setAttribute('aria-valuemin', -180); svg.setAttribute('aria-valuemax', 180);
    svg.addEventListener('keydown', e => { const d = { ArrowLeft: -4, ArrowRight: 4 }[e.key]; if (d) { e.preventDefault(); st.lamp.az = Math.max(-180, Math.min(180, st.lamp.az + d)); change(); } });
    svg.draw = () => {
      const L = st.lamp, a = L.az * Math.PI / 180, r = L.dist * 34, x = 120 + Math.sin(a) * r, y = 92 + Math.cos(a) * r, w = Math.max(8, L.size * 34), t = Math.atan2(92 - y, 120 - x), px = -Math.sin(t) * w / 2, py = Math.cos(t) * w / 2;
      svg.setAttribute('aria-valuenow', L.az); svg.setAttribute('aria-valuetext', L.az + ' degrees, ' + L.dist + ' metres');
      svg.innerHTML = `<svg viewBox="0 0 240 210"><rect x="20" y="6" width="200" height="5" fill="currentColor" opacity=".45"/><text x="26" y="26">backdrop</text><g fill="none" stroke="currentColor" opacity=".25">${[34, 68, 102].map(q => `<circle cx="120" cy="92" r="${q}"/>`).join('')}</g><polygon points="${x + px},${y + py} ${x - px},${y - py} 120,84 120,100" fill="#ffd257" opacity=".5"/>${L.rim ? `<circle cx="${L.az < 0 ? 170 : 70}" cy="36" r="7" fill="#ffd257" stroke="currentColor"/>` : ''}<ellipse cx="120" cy="90" rx="15" ry="19" fill="var(--ink)"/><path d="M116 107l4 8 4-8z" fill="var(--ink)"/><g transform="translate(120 194)"><rect x="-13" y="-7" width="26" height="15" rx="3" fill="var(--ink)"/><rect x="-5" y="-13" width="10" height="7" fill="var(--ink)"/></g><text x="140" y="200">camera</text><line x1="${x + px}" y1="${y + py}" x2="${x - px}" y2="${y - py}" stroke="var(--ink)" stroke-width="8" stroke-linecap="round"/><line x1="${x + px}" y1="${y + py}" x2="${x - px}" y2="${y - py}" stroke="#ffd257" stroke-width="4" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="17" fill="transparent" stroke="var(--ink)" stroke-dasharray="3 4"/></svg>`;
    };
    return svg;
  }

  /* ---------- the camera ---------- */
  const BASE = { scene: 'market', env: 'noon', ap: S.f('4'), sh: S.t('1/125'), iso: 0, ec: 0, stops: 0, light: 0, f: 50, fMin: 24, fMax: 135, wb: 5500, tint: 0, roll: 0, ax: 0, ay: 0, support: 'tripod', nd: 0, flash: 0, frames: 1, spacing: 2, local: .35, grid: '', look: '', looks: [], jpeg: 0, mode: 'M', lamp: { az: 32, el: 38, dist: 1.2, size: .6, fill: .2, rim: false, cam: 1.6, back: 1.2 } };
  Lab.presets = o => { const r = {}; for (const k in o) r[k] = k === 'ap' ? S.f(o[k]) : k === 'sh' ? S.t(o[k]) : k === 'iso' ? S.i(o[k]) : o[k]; return r; };

  Lab.camera = (host, cfg) => {
    const start = () => { const s = Object.assign({}, BASE, Lab.presets(cfg.set || {})); s.lamp = Object.assign({}, BASE.lamp, (cfg.set || {}).lamp); if (s.edit) s.edit = Object.assign({ exposure: 0, contrast: 0, highlights: 0, shadows: 0, blacks: 0, sat: 0, temp: 0 }, s.edit); const c = Lab.scenes[s.scene].cam; s.D = s.D || c.D; s.S = s.S || s.D; s.camY = s.camY || c.y; if (!Lab.scenes[s.scene].envs[s.env]) s.env = Object.keys(Lab.scenes[s.scene].envs)[0]; return s; };
    const st = start(); let sim = Lab.sim, queued = 0, dead = false, last = {}, sized = false;
    if (!sim) { try { sim = new Lab.Sim(); } catch (e) { console.error(e); sim = { failed: true }; } Lab.sim = sim; }
    const has = k => cfg.controls.includes(k), refresh = [];
    const over = h('div', { class: 'over' }), hud = h('div', { class: 'hud' }), wrap = h('div', { class: 'view' }), note = h('p', { class: 'wait' }, 'Setting up the camera…');
    const can = has('aim') || has('S') || (has('meter')); if (can) { wrap.tabIndex = 0; wrap.setAttribute('role', 'group'); }
    wrap.setAttribute('aria-label', has('aim') ? 'Viewfinder. Drag, or use the arrow keys, to point the camera' : has('S') ? 'Viewfinder. Click something to focus on it' : 'Viewfinder');
    wrap.append(note, over); const ruler = cfg.ruler ? h('div', { class: 'ruler' }) : null, hist = cfg.hist ? h('canvas', { class: 'hist', role: 'img', 'aria-label': 'Histogram of the photo' }) : null, reads = h('dl', { class: 'reads', 'aria-live': 'off' });
    const tip = cfg.tip ? h('p', { class: 'tip' }, cfg.tip) : null;
    host.append(h('div', { class: 'body' }, wrap, hud), h('div', { class: 'under' }, tip, ruler, hist, reads));
    if (sim.failed) { note.textContent = 'The live camera needs WebGL 2, which this browser has turned off or does not support. The lesson text and quiz still work.'; note.classList.add('bad'); return { st, panel: h('div'), destroy() { }, shoot: () => null }; }
    wrap.prepend(sim.canvas);

    /* controls */
    const change = () => { refresh.forEach(f => f()); draw(); };
    const panel = h('div', { class: 'controls' });
    cfg.controls.forEach(k => {
      if (k === 'aim') return; if (k === 'lamp') { const m = lampMap(st, change); refresh.push(m.draw); panel.append(h('div', { class: 'ctl' }, h('div', { class: 'row' }, h('span', {}, 'Lamp position, from above'), h('output', {})), m)); refresh.push(() => { m.parentNode.querySelector('output').textContent = Lab.lightPattern(st.lamp)[0]; }); return; }
      const c = C[k], id = 'c-' + k;
      if (c.toggle) {
        const obj = k === 'rim' ? st.lamp : st, b = h('button', { type: 'button', class: 'toggle', id, onclick: () => { obj[c.key] = !obj[c.key]; if (k === 'dolly' && st.dolly) st.D = st.f / 85 * 2.4; st.touched = k; change(); } }, h('i'), c.label);
        refresh.push(() => b.setAttribute('aria-pressed', !!obj[c.key])); panel.append(b); return;
      }
      if (c.seg) {
        const g = h('div', { class: 'seg ' + (c.cls || ''), role: 'group', 'aria-label': c.label }), box = h('div', { class: 'ctl' }, h('div', { class: 'row' }, h('span', {}, c.label)), g);
        c.seg(st).forEach(([v, l]) => g.append(h('button', { type: 'button', 'data-v': v, onclick: () => { st[c.key] = v; if (k === 'scene') { const sc = Lab.scenes[v]; st.env = Object.keys(sc.envs)[0]; st.D = st.S = sc.cam.D; st.camY = sc.cam.y; st.ec = 0; st.mx = sc.focus && sc.focus[0]; st.my = sc.focus && sc.focus[1]; } change(); } }, l)));
        refresh.push(() => g.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === String(st[c.key])))); panel.append(box); return;
      }
      const step = cfg.fullStops && c.stops ? 3 : 1, out = h('output', { for: id }), ic = c.iris ? h('span', {}) : null;
      const r = h('input', { type: 'range', id, min: c.min, max: c.max, step, class: c.cls, oninput: () => { c.set(st, +r.value); if (k === 'f' && st.dolly) { st.D = st.f / 85 * 2.4; } if ((k === 'f' && st.dolly)) st.S = st.D; change(); } });
      const box = h('div', { class: 'ctl' + (c.small ? ' small' : '') }, h('div', { class: 'row' }, h('label', { for: id }, ic, c.label), out), r, c.ends ? h('div', { class: 'ends', 'aria-hidden': 'true' }, h('span', {}, c.ends[0]), h('span', {}, c.ends[1])) : null);
      refresh.push(() => { const v = c.get(st); if (Math.abs(+r.value - v) > .5 || document.activeElement !== r) r.value = v; r.style.setProperty('--v', (v - c.min) / (c.max - c.min) * 100 + '%'); const t = c.text(st); out.textContent = t; r.setAttribute('aria-valuetext', t); if (ic) ic.innerHTML = iris(S.fVal(st.ap)); const auto = st.mode === 'A' && k === 'sh' || st.mode === 'S' && k === 'ap' || st.mode === 'P' && (k === 'ap' || k === 'sh'); r.disabled = auto; box.classList.toggle('auto', auto); if (c.when) box.hidden = !c.when(st); });
      panel.append(box);
    });

    /* turn dial positions into optics */
    function resolve() {
      const sc = Lab.scenes[st.scene], env = sc.envs[st.env], target = env.ev + st.light / 3 - st.ec / 3 - st.nd, iso = S.iVal(st.iso);
      if (!st.meter) {
        const tFor = ap => Math.round(15 - 3 * Math.log2(S.fVal(ap) ** 2 / Math.pow(2, target + Math.log2(iso / 100))));
        if (st.mode === 'P') { st.ap = Math.max(0, Math.min(22, Math.round((target - 3) * 1.55))); st.sh = Math.max(0, Math.min(54, tFor(st.ap))); while (st.sh < 33 && st.ap > 0) { st.ap--; st.sh = Math.max(0, Math.min(54, tFor(st.ap))); } } // keep 1/60 s or faster while the lens allows
        if (st.mode === 'A') st.sh = Math.max(0, Math.min(54, tFor(st.ap)));
        if (st.mode === 'S') { const n2 = S.tVal(st.sh) * Math.pow(2, target + Math.log2(iso / 100)); st.ap = Math.max(0, Math.min(nMax, Math.round(3 * Math.log2(n2) - 3))); }
      }
      const L = st.looks.find(l => l[0] === st.look), i = ILLUM[st.illum];
      return { N: S.fVal(st.ap), T: S.tVal(st.sh), iso, f: st.f, D: st.D, S: st.S, support: st.support, pan: st.pan, ax: st.ax, ay: st.ay, camY: st.camY, roll: -st.roll * Math.PI / 180, zoom: L ? L[4] : 1, zx: L ? L[2] : 0, zy: L ? L[3] : 0, nd: st.nd, light: st.light / 3, flash: FLASH[st.flash], hold: st.hold, holdGain: Math.pow(2, st.stops), meter: st.meter, mx: st.mx, my: st.my, ec: st.ec / 3, wb: st.wb, wbTint: st.tint, illumT: i && i[1], illumTint: i && i[2], zebra: st.zebra, frames: st.frames, spacing: st.spacing, local: st.local, edit: st.edit && !st.before ? st.edit : null, jpeg: st.jpeg, studio: st.studio, lamp: st.studio && has('dolly') ? Object.assign({}, st.lamp, { cam: st.f / 85 * 1.25 }) : st.lamp };
    }
    function paint() {
      queued = 0; if (dead) return; const s = resolve();
      sim.setScene(Lab.scenes[st.scene], st.env); let m;
      m = sim.render(s);
      if (st.meter) { s.T = s.N * s.N / Math.pow(2, sim.env.ev - Math.log2(s.gain) + Math.log2(s.iso / 100)); st.sh = Math.max(0, Math.min(54, Math.round(15 - 3 * Math.log2(s.T)))); }
      m.offset = Math.log2(s.gainAmb); if (cfg.hist || cfg.needHist) { const H = sim.histogram(s); m.hi = H.hi; m.lo = H.lo; if (hist) drawHist(hist, H); }
      last = { m, s }; note.hidden = true;
      if (ruler) drawRuler(ruler, st, m);
      const meterV = st.hold ? 0 : st.meter ? st.ec / 3 : m.offset, x = 50 + Math.max(-3.3, Math.min(3.3, meterV)) / 3.3 * 46;
      hud.innerHTML = st.studio ? `<span>${has('dolly') ? `<b>${st.f}</b> mm, camera <b>${metres(st.f / 85 * 1.25)}</b> from the nose` : `<b>${Lab.lightPattern(st.lamp)[0]}</b>`}</span>` : st.hold ? `<span><b>${has('sh') ? S.T_LABEL[st.sh] : C.stops.text(st)}</b></span><span>${has('sh') ? 'brightness held steady' : 'light compared with base'}</span>` : `${has('mode') || st.mode !== 'M' ? `<b class="mode">${st.mode}</b>` : ''}<span class="${st.mode === 'A' || st.mode === 'P' ? 'au' : ''}"><b>${S.T_LABEL[st.sh]}</b></span><span class="${st.mode === 'S' || st.mode === 'P' ? 'au' : ''}"><b>f/${S.F_LABEL[st.ap]}</b></span><span class="needle" title="Light meter, in stops"><i style="left:${x}%"></i>${[-3, -2, -1, 0, 1, 2, 3].map(v => `<u style="left:${50 + v / 3.3 * 46}%">${v > 0 ? '+' + v : v < 0 ? '−' + -v : 0}</u>`).join('')}</span><span>ISO <b>${S.I_LABEL[st.iso]}</b></span>${has('f') || cfg.showF ? `<span><b>${st.f}</b> mm</span>` : ''}`;
      let o = ''; if (st.grid) { const q = st.grid === 'golden' ? 38.2 : st.grid === 'thirds' ? 33.33 : 50; for (const v of q === 50 ? [50] : [q, 100 - q]) o += `<i class="gx" style="left:${v}%"></i><i class="gy" style="top:${v}%"></i>`; }
      if (has('S') && !st.look && st.fx != null) o += `<i class="af" style="left:${st.fx * 100}%;top:${st.fy * 100}%"></i>`;
      if (st.meter === 'spot') o += `<i class="spot" style="left:${st.mx * 100}%;top:${st.my * 100}%"></i>`; if (st.meter === 'centre') o += '<i class="centre"></i>'; over.innerHTML = o;
      const list = cfg.read ? cfg.read(st, m, s) : []; reads.innerHTML = ''; list.filter(Boolean).forEach(([a, b, c]) => reads.append(h('div', {}, h('dt', {}, a), h('dd', {}, b), c ? h('p', {}, c) : null))); reads.hidden = !list.length;
      if (cfg.onState) cfg.onState(st, m, s);
    }
    const draw = () => { if (!queued && !dead && sized) queued = requestAnimationFrame(paint); };

    /* pointing at the viewfinder */
    const pos = e => { const b = wrap.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; };
    const aim = (dx, dy) => { st.ax = Math.max(-.5, Math.min(.5, st.ax + dx)); st.ay = Math.max(-.25, Math.min(.3, st.ay + dy)); change(); };
    if (has('aim')) {
      wrap.classList.add('drag'); let p = null; wrap.addEventListener('pointerdown', e => { p = pos(e); wrap.setPointerCapture(e.pointerId); }); wrap.addEventListener('pointermove', e => { if (!p) return; const q = pos(e); aim(-(q[0] - p[0]) * 36 / st.f, (q[1] - p[1]) * 24 / st.f); p = q; }); for (const t of ['pointerup', 'pointercancel']) wrap.addEventListener(t, () => { p = null; });
      wrap.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (d) { e.preventDefault(); aim(d[0] * .8 / st.f, d[1] * .8 / st.f); } });
    } else if (has('S')) wrap.addEventListener('click', e => { if (st.look || !last.s) return; const [x, y] = pos(e), d = sim.pick(last.s, x, y); if (d) { st.S = d > 400 ? 1e4 : d; st.fx = x; st.fy = y; change(); } });
    else if (has('meter')) wrap.addEventListener('click', e => { [st.mx, st.my] = pos(e); change(); });
    if (has('S') || has('aim') || has('meter')) wrap.classList.add('live');

    const fit = new ResizeObserver(() => { const w = wrap.clientWidth; if (!w || dead) return; sim.resize(w * Math.min(1.6, devicePixelRatio || 1)); if (!sized) { sized = true; setTimeout(change, 30); } else change(); });
    fit.observe(wrap);
    const reset = () => { const n = start(); for (const k in st) if (!(k in n)) delete st[k]; const lamp = Object.assign(st.lamp, n.lamp); Object.assign(st, n); st.lamp = lamp; if (st.scene && Lab.scenes[st.scene].focus) [st.mx, st.my] = Lab.scenes[st.scene].focus; change(); };
    if (Lab.scenes[st.scene].focus) [st.mx, st.my] = Lab.scenes[st.scene].focus;
    return { st, panel, reset, change, last: () => last, paint, destroy() { dead = true; fit.disconnect(); cancelAnimationFrame(queued); }, thumb: w => { paint(); return sim.thumb(w); } };
  };

  /* Where a world point lands in the frame, 0..1 from top left. */
  Lab.project = (st, X, Y, d) => { const sc = Lab.scenes[st.scene], a = (X - sc.cam.x) * st.f / d - st.ax * st.f, b = (Y - st.camY) * st.f / d - st.ay * st.f, r = -st.roll * Math.PI / 180, x = Math.cos(r) * a + Math.sin(r) * b, y = -Math.sin(r) * a + Math.cos(r) * b; return [x / 36 + .5, .5 - y / 24]; };
})();
