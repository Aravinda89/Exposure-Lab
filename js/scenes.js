/* Exposure Lab: painted scenes. World units are metres, y points up, the ground is y = 0.
 * Keep painted colours below 246 per channel: a channel at 255 is treated as a lamp that emits light. */
(function () {
  'use strict';
  const Lab = (window.Lab = window.Lab || {});
  const TAU = Math.PI * 2;

  /* ---------- drawing helpers ---------- */
  const fill = (c, s) => { c.fillStyle = s; c.fill(); };
  const ell = (c, x, y, rx, ry, s, rot) => { c.beginPath(); c.ellipse(x, y, rx, ry == null ? rx : ry, rot || 0, 0, TAU); fill(c, s); };
  const box = (c, x, y, w, h, s) => { c.fillStyle = s; c.fillRect(x, y, w, h); };
  const rbox = (c, x, y, w, h, r, s) => { c.beginPath(); c.roundRect(x, y, w, h, r); fill(c, s); };
  const line = (c, pts, w, s) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.lineWidth = w; c.strokeStyle = s; c.stroke(); };
  const poly = (c, pts, s) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); fill(c, s); };
  const path = (c, d, s) => { const p = new Path2D(d); if (s) { c.fillStyle = s; c.fill(p); } return p; };
  const lg = (c, x0, y0, x1, y1, ...st) => { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach((s, i) => g.addColorStop(i / (st.length - 1), s)); return g; };
  const rg = (c, x, y, r, ...st) => { const g = c.createRadialGradient(x, y, 0, x, y, r); st.forEach((s, i) => g.addColorStop(i / (st.length - 1), s)); return g; };
  const smooth = (c, pts, close) => { // Catmull-Rom through points
    const n = pts.length, P = i => close ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))];
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 0; i < (close ? n : n - 1); i++) { const a = P(i - 1), b = P(i), d = P(i + 1), e = P(i + 2); c.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]); }
    if (close) c.closePath();
  };
  const ridge = (c, r, x0, x1, step, base, amp, floor, s) => { // hills and treelines
    const p = [[x0, floor]]; let y = base; for (let x = x0; x <= x1; x += step) { y += (r() - .5) * amp; y += (base - y) * .25; p.push([x, y]); } p.push([x1, floor]);
    c.beginPath(); c.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); c.lineTo(x1, floor); c.closePath(); fill(c, s);
  };
  const LAMP = '#ffd9a0';

  /* ---------- a person, front view, 1.8 m tall ---------- */
  function person(c, o) {
    o = Object.assign({ coat: '#c98f2c', coatD: '#8f5f1c', coatL: '#e2b155', scarf: '#8d2f3d', scarfD: '#5f1c2a', scarfL: '#b14a55', hat: '#24505e', hatD: '#163641', hatL: '#3d7080', skin: '#c68a68', skinD: '#8f553c', skinL: '#e3b090', hair: '#35201a' }, o);
    // legs and boots
    rbox(c, -.17, .1, .15, .75, .04, '#2c3444'); rbox(c, .02, .1, .15, .75, .04, '#252c3a');
    rbox(c, -.2, 0, .19, .14, .04, '#3b2619'); rbox(c, .01, 0, .19, .14, .04, '#321f14');
    // coat
    const coat = path(c, 'M-.075 1.49 C-.16 1.47 -.23 1.44 -.25 1.36 C-.29 1.2 -.32 .95 -.31 .74 L-.22 .7 L-.2 .52 L.2 .52 L.22 .7 L.31 .74 C.32 .95 .29 1.2 .25 1.36 C.23 1.44 .16 1.47 .075 1.49 Z', o.coat);
    c.save(); c.clip(coat);
    box(c, -.4, .4, .8, 1.2, lg(c, -.3, 0, .3, 0, o.coatL, o.coat, o.coat, o.coatD));
    line(c, [[-.19, 1.3], [-.205, 1.0], [-.2, .72]], .012, 'rgba(70,40,8,.5)'); line(c, [[.19, 1.3], [.205, 1.0], [.2, .72]], .014, 'rgba(50,26,4,.55)');
    line(c, [[0, 1.45], [0, .5]], .006, 'rgba(60,34,6,.8)');
    poly(c, [[-.02, 1.46], [-.13, 1.46], [-.16, 1.27], [-.1, 1.25], [-.005, 1.12]], o.coatL); poly(c, [[.02, 1.46], [.13, 1.46], [.16, 1.27], [.1, 1.25], [.005, 1.12]], o.coat);
    line(c, [[-.13, 1.45], [-.16, 1.27], [-.1, 1.25], [-.005, 1.12]], .005, 'rgba(70,40,8,.7)'); line(c, [[.13, 1.45], [.16, 1.27], [.1, 1.25], [.005, 1.12]], .006, 'rgba(60,30,5,.8)');
    c.save(); c.setLineDash([.006, .006]); line(c, [[-.12, 1.44], [-.149, 1.277], [-.095, 1.26]], .0016, 'rgba(255,232,180,.5)'); line(c, [[-.292, .78], [-.292, .72], [.292, .72]], .0016, 'rgba(60,34,6,.8)'); c.restore();
    for (let y = 1.07; y > .55; y -= .13) { ell(c, .035, y, .0135, .0135, '#4a2c12'); ell(c, .033, y + .002, .01, .01, '#6d4520'); for (const q of [-.003, .003]) ell(c, .034 + q, y, .0014, .0014, '#1c0f05'); }
    rbox(c, -.17, .86, .11, .025, .006, o.coatD); rbox(c, .07, .86, .11, .025, .006, '#7d5217');
    // woven texture, only visible when the focus is right
    for (let i = 0; i < 90; i++) line(c, [[-.32, .52 + i * .011], [.32, .53 + i * .011]], .0016, i % 2 ? 'rgba(60,34,6,.17)' : 'rgba(255,230,170,.13)');
    for (let i = 0; i < 60; i++) line(c, [[-.32 + i * .011, .5], [-.32 + i * .011, 1.5]], .0014, 'rgba(60,34,6,.13)');
    c.restore();
    // hair behind the head
    path(c, 'M-.1 1.72 C-.125 1.64 -.125 1.54 -.105 1.475 C-.07 1.45 .07 1.45 .105 1.475 C.125 1.54 .125 1.64 .1 1.72 Z', o.hair);
    // neck
    rbox(c, -.045, 1.42, .09, .14, .02, o.skinD);
    // face
    const face = path(c, 'M-.083 1.7 C-.09 1.63 -.086 1.575 -.062 1.54 C-.042 1.512 -.02 1.5 0 1.5 C.02 1.5 .042 1.512 .062 1.54 C.086 1.575 .09 1.63 .083 1.7 C.08 1.76 -.08 1.76 -.083 1.7 Z', o.skin);
    c.save(); c.clip(face);
    box(c, -.1, 1.48, .2, .3, lg(c, -.09, 1.62, .09, 1.6, o.skinL, o.skin, o.skin, o.skinD));
    box(c, -.1, 1.48, .2, .06, lg(c, 0, 1.54, 0, 1.495, 'rgba(120,60,40,0)', 'rgba(110,55,36,.55)'));
    ell(c, -.05, 1.59, .026, .02, rg(c, -.05, 1.59, .026, 'rgba(214,96,84,.5)', 'rgba(214,96,84,0)')); ell(c, .05, 1.59, .026, .02, rg(c, .05, 1.59, .026, 'rgba(190,76,66,.5)', 'rgba(190,76,66,0)'));
    box(c, -.1, 1.68, .2, .08, lg(c, 0, 1.665, 0, 1.7, 'rgba(70,30,20,0)', 'rgba(60,26,18,.5)'));
    c.restore();
    // eyes
    for (const s of [-1, 1]) {
      const x = s * .034, y = 1.637;
      ell(c, x, y + .002, .019, .013, 'rgba(110,56,38,.32)');
      const eye = path(c, `M${x - .0155} ${y} Q${x} ${y + .014} ${x + .0155} ${y + .001} Q${x} ${y - .0095} ${x - .0155} ${y} Z`, '#efe7e0');
      c.save(); c.clip(eye); ell(c, x + .001, y + .0015, .0076, .0076, '#4b2c1a'); ell(c, x + .001, y + .0015, .0058, .0058, '#7a4b28'); ell(c, x + .001, y + .0015, .0034, .0034, '#0d0806'); ell(c, x - .0015, y + .0045, .0017, .0017, '#f4f4f0'); c.restore();
      c.beginPath(); c.moveTo(x - .0165, y); c.quadraticCurveTo(x, y + .0155, x + .0165, y + .0015); c.lineWidth = .003; c.strokeStyle = '#1b0f0c'; c.stroke();
      for (let k = 0; k < 7; k++) { const q = k / 6, ex = x - .0155 + q * .031, ey = y + .0075 * Math.sin(q * Math.PI) + .0005; line(c, [[ex, ey], [ex + (q - .5) * .008 + s * .001, ey + .0055]], .0009, '#1b0f0c'); }
      c.beginPath(); c.moveTo(x - s * .019, y + .0215); c.quadraticCurveTo(x + s * .002, y + .031, x + s * .021, y + .02); c.lineWidth = .0052; c.strokeStyle = 'rgba(48,27,20,.9)'; c.stroke();
    }
    // nose, mouth
    c.beginPath(); c.moveTo(.006, 1.63); c.quadraticCurveTo(.012, 1.6, .013, 1.592); c.quadraticCurveTo(.011, 1.583, 0, 1.583); c.lineWidth = .0026; c.strokeStyle = 'rgba(120,62,42,.6)'; c.stroke();
    ell(c, -.004, 1.594, .0045, .006, 'rgba(250,214,188,.55)'); ell(c, -.0065, 1.5855, .0028, .0016, 'rgba(80,36,24,.7)'); ell(c, .0075, 1.5855, .0028, .0016, 'rgba(80,36,24,.7)');
    path(c, 'M-.026 1.557 Q-.008 1.563 0 1.559 Q.008 1.563 .026 1.557 Q.012 1.538 0 1.538 Q-.012 1.538 -.026 1.557 Z', '#a34a48');
    c.beginPath(); c.moveTo(-.028, 1.5585); c.quadraticCurveTo(0, 1.547, .028, 1.5585); c.lineWidth = .0022; c.strokeStyle = '#5e2424'; c.stroke(); ell(c, 0, 1.543, .009, .0022, 'rgba(240,170,160,.5)');
    // hair at the sides, strand by strand
    for (const s of [-1, 1]) {
      path(c, `M${s * .08} 1.72 C${s * .068} 1.66 ${s * .086} 1.6 ${s * .076} 1.5 C${s * .1} 1.47 ${s * .12} 1.49 ${s * .118} 1.55 C${s * .122} 1.63 ${s * .108} 1.7 ${s * .1} 1.73 Z`, o.hair);
      for (let k = 0; k < 9; k++) { const q = k / 8; c.beginPath(); c.moveTo(s * (.083 + q * .02), 1.71); c.bezierCurveTo(s * (.076 + q * .036), 1.64, s * (.086 + q * .032), 1.58, s * (.079 + q * .034), 1.495); c.lineWidth = .0013; c.strokeStyle = s < 0 ? 'rgba(160,104,74,.55)' : 'rgba(110,68,48,.45)'; c.stroke(); }
    }
    // beanie
    const hat = path(c, 'M-.104 1.7 C-.112 1.8 -.07 1.862 0 1.864 C.07 1.862 .112 1.8 .104 1.7 Z', o.hat);
    c.save(); c.clip(hat); box(c, -.12, 1.68, .24, .2, lg(c, -.11, 0, .11, 0, o.hatL, o.hat, o.hat, o.hatD));
    for (let i = -11; i <= 11; i++) { c.beginPath(); c.moveTo(i * .0098, 1.7); c.quadraticCurveTo(i * .0104, 1.8, i * .003, 1.866); c.lineWidth = .0036; c.strokeStyle = i % 2 ? 'rgba(8,26,32,.45)' : 'rgba(150,200,210,.2)'; c.stroke(); }
    c.restore();
    rbox(c, -.109, 1.682, .218, .044, .014, lg(c, -.11, 0, .11, 0, o.hatL, o.hat, o.hatD)); for (let i = -12; i <= 12; i++) line(c, [[i * .0086, 1.686], [i * .0086, 1.722]], .003, i % 2 ? 'rgba(8,26,32,.5)' : 'rgba(160,210,220,.22)');
    ell(c, 0, 1.873, .024, .022, o.hat); for (let k = 0; k < 40; k++) { const a = k * 2.4, q = .01 + (k % 5) * .0036; line(c, [[Math.cos(a) * q, 1.873 + Math.sin(a) * q], [Math.cos(a) * (q + .008), 1.873 + Math.sin(a) * (q + .008)]], .0018, k % 3 ? o.hatL : o.hatD); }
    // scarf
    const sc = path(c, 'M-.108 1.49 C-.12 1.43 -.09 1.395 0 1.385 C.09 1.395 .12 1.43 .108 1.49 C.09 1.525 .06 1.5 0 1.493 C-.06 1.5 -.09 1.525 -.108 1.49 Z', o.scarf);
    c.save(); c.clip(sc); box(c, -.13, 1.37, .26, .16, lg(c, -.11, 0, .11, 0, o.scarfL, o.scarf, o.scarfD));
    for (let i = -14; i <= 14; i++) line(c, [[i * .009, 1.53], [i * .0082 + .006, 1.38]], .0026, i % 2 ? 'rgba(40,6,14,.45)' : 'rgba(240,150,150,.2)');
    c.beginPath(); c.moveTo(-.11, 1.45); c.quadraticCurveTo(0, 1.415, .11, 1.46); c.lineWidth = .006; c.strokeStyle = 'rgba(40,6,14,.5)'; c.stroke(); c.restore();
    const tail = path(c, 'M.02 1.42 L.082 1.43 L.095 1.16 L.028 1.15 Z', lg(c, .02, 0, .1, 0, o.scarf, o.scarfD));
    c.save(); c.clip(tail); for (let i = 0; i < 26; i++) line(c, [[.01, 1.16 + i * .0105], [.1, 1.163 + i * .0105]], .0028, i % 2 ? 'rgba(40,6,14,.4)' : 'rgba(240,150,150,.18)'); c.restore();
    for (let i = 0; i < 8; i++) line(c, [[.031 + i * .0086, 1.156], [.03 + i * .0088, 1.122]], .0028, i % 2 ? o.scarf : o.scarfD);
  }
  Lab.paintPerson = person;

  /* ---------- market square: portraits, light and exposure ---------- */
  const marketEnv = {
    noon: { label: 'Noon', ev: 14, T: 5500, sky: ['#4d8fcf', '#a9d3ec', '#dfeef0'], wall: 1, win: '#5c7282', tree: ['#35522a', '#4e7338', '#7d9d4c'], star: 0 },
    golden: { label: 'Golden hour', ev: 11, T: 4300, sky: ['#7d97c0', '#e8c39c', '#f3d6a2'], wall: .92, win: '#a98a62', tree: ['#3e4420', '#6d6a2c', '#a98f3e'], star: 0 },
    dusk: { label: 'Dusk', ev: 7, T: 7600, sky: ['#23386f', '#7a6f9f', '#dd9a86'], wall: .62, win: LAMP, tree: ['#1c2a2a', '#2c4038', '#41584a'], star: 0 },
    night: { label: 'Night', ev: 4, T: 6200, sky: ['#070b1c', '#101a38', '#2a2f55'], wall: .34, win: LAMP, tree: ['#0f1615', '#1b2723', '#2c3a30'], star: 1 },
  };
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); return `rgb(${[n >> 16, n >> 8 & 255, n & 255].map(v => Math.min(243, Math.round(v * k))).join()})`; };
  const strings = (seed, spans) => ({
    paint(c, e, r) {
      for (const [x0, x1, y, sag, n] of spans) {
        const p = []; for (let i = 0; i <= 30; i++) { const q = i / 30; p.push([x0 + (x1 - x0) * q, y - sag * 4 * q * (1 - q)]); } line(c, p, .012, '#1d1a18');
        for (let i = 0; i < n; i++) { const q = (i + .5) / n, x = x0 + (x1 - x0) * q, yy = y - sag * 4 * q * (1 - q) - .06; box(c, x - .012, yy + .02, .024, .05, '#1d1a18'); const col = ['#ffd9a0', '#ffcf8c', '#ffe3b8', '#ffc47a'][Math.floor(r() * 4)]; ell(c, x, yy, .035, .04, col); }
      }
    }, seed,
  });
  const market = {
    name: 'Market square', cam: { x: .13, y: 1.58, D: 2.4 }, subjectZ: 0, bgZ: 9, envs: marketEnv,
    layers: [
      { abs: 100, opt: 1e5, b: [-90, -20, 90, 80], clamp: true, paint(c, e, r) { box(c, -90, -20, 180, 100, lg(c, 0, 42, 0, 0, ...e.sky)); if (e.star) for (let i = 0; i < 260; i++) ell(c, r() * 180 - 90, 8 + r() * 60, .05 + r() * .06, null, `rgba(230,235,245,${.25 + r() * .6})`); else for (let i = 0; i < 16; i++) { const x = r() * 160 - 80, y = 16 + r() * 34; for (let k = 0; k < 7; k++) ell(c, x + (r() - .5) * 14, y + (r() - .5) * 1.6, 3 + r() * 4, .7 + r() * 1.1, 'rgba(240,236,232,.2)'); } } },
      { z: 34, b: [-70, 0, 70, 24], lampEv: 6.6, paint(c, e, r) { // old-town facades
        const cols = ['#b9a48c', '#a98672', '#c2b39a', '#9c8f86', '#b7997a', '#8d8a90']; let x = -70;
        while (x < 70) { const w = 5 + r() * 5, h = 9 + r() * 9, col = cols[Math.floor(r() * 6)]; box(c, x, 0, w, h, lg(c, x, 0, x + w, 0, shade(col, e.wall), shade(col, e.wall * .8))); poly(c, [[x - .2, h], [x + w + .2, h], [x + w * .72, h + 2.4], [x + w * .28, h + 2.4]], shade('#7a4a3a', e.wall));
          const nx = Math.floor(w / 1.7); for (let fy = 3.6; fy < h - 1.4; fy += 2.6) for (let i = 0; i < nx; i++) { const wx = x + (i + .5) * w / nx - .45; box(c, wx - .1, fy - .1, 1.1, 1.75, shade('#d8cdbb', e.wall)); box(c, wx, fy, .9, 1.55, e.win[1] === 'f' && r() > .45 ? '#262b38' : e.win); box(c, wx + .42, fy, .06, 1.55, shade('#cfc4b2', e.wall)); }
          x += w + .1; } } },
      { z: 16, b: [-22, 0, 26, 9], paint(c, e, r) { for (const tx of [-15, -7.5, 2.6, 8.4, 15, 21]) { rbox(c, tx - .16, 0, .32, 3.4, .1, shade('#4a3829', .5 + e.wall * .5)); for (let i = 0; i < 230; i++) { const a = r() * TAU, q = Math.sqrt(r()), y = 4.9 + Math.sin(a) * q * 2.1; ell(c, tx + Math.cos(a) * q * 2.3, y, .22 + r() * .26, .18 + r() * .2, e.tree[Math.min(2, Math.floor((y - 2.8) / 1.5 + r() * .9))], r() * 3); } } } },
      { z: 13, b: [-9, 0, 9, 5], ...strings(3, [[-9, -1, 3.9, .7, 15], [-1, 8.5, 3.8, .8, 17]]) },
      { z: 10.5, b: [-8, 0, 8, 2], paint(c, e, r) { for (const [x, col, k] of [[-4.6, '#5b6b7d', 1], [-4.05, '#8a4e4a', .94], [.95, '#4f5d49', 1.02], [2.9, '#a58a5c', .96], [3.35, '#54506b', .9]]) { const g = .45 + e.wall * .55; c.save(); c.translate(x, 0); c.scale(k, k); rbox(c, -.15, 0, .13, .86, .05, shade('#2b3040', g)); rbox(c, .02, 0, .13, .86, .05, shade('#262a38', g)); path(c, 'M-.2 1.42 C-.28 1.3 -.27 .9 -.24 .78 L.24 .78 C.27 .9 .28 1.3 .2 1.42 C.1 1.5 -.1 1.5 -.2 1.42 Z', shade(col, g)); ell(c, 0, 1.6, .095, .125, shade('#b98364', g)); ell(c, 0, 1.655, .1, .085, shade('#33231c', g)); c.restore(); } } },
      { z: 6.4, b: [-4.4, 0, 4.6, 3.6], paint(c, e, r) { // two market stalls
        const g = .5 + e.wall * .5;
        for (const [x, a, b] of [[-3.9, '#c14a3c', '#e9dfcc'], [1.15, '#2f7f86', '#e9dfcc']]) {
          box(c, x, 0, .07, 2.4, shade('#5a4330', g)); box(c, x + 2.73, 0, .07, 2.4, shade('#5a4330', g)); box(c, x + .05, .9, 2.7, 1.3, shade('#3a2c24', g)); box(c, x, 0, 2.8, .95, shade('#7d5a3b', g)); for (let i = 0; i < 9; i++) line(c, [[x + i * .35, 0], [x + i * .35, .95]], .012, shade('#4e3724', g));
          for (let k = 0; k < 3; k++) { box(c, x + .12 + k * .88, .92, .8, .14, shade('#8f6c46', g)); for (let i = 0; i < 24; i++) ell(c, x + .18 + k * .88 + r() * .68, 1.06 + r() * .14, .05, null, shade([['#d9822b', '#e39a3a'], ['#a8323a', '#c24646'], ['#7f9c3a', '#9ab04e']][k][i % 2], g)); }
          for (let i = 0; i < 8; i++) { const w = 2.8 / 8, X = x + i * w; path(c, `M${X} 2.4 L${X + w} 2.4 L${X + w} 2.02 Q${X + w / 2} 1.88 ${X} 2.02 Z`, shade(i % 2 ? b : a, g)); poly(c, [[X, 2.4], [X + w, 2.4], [X + w * .8 + (x + 1.4 - X - w / 2) * .12, 2.95], [X + w * .2 + (x + 1.4 - X - w / 2) * .12, 2.95]], shade(i % 2 ? b : a, g * .84)); }
          for (const q of [.55, 1.4, 2.25]) { line(c, [[x + q, 2], [x + q, 1.86]], .012, '#222'); ell(c, x + q, 1.76, .085, .1, '#ffc67c'); box(c, x + q - .05, 1.85, .1, .025, '#2a2320'); box(c, x + q - .05, 1.65, .1, .025, '#2a2320'); }
        } } },
      { z: 4.6, b: [-5, 0, 5, 4], ...strings(9, [[-5, 4.8, 2.75, .42, 24]]) },
      { kind: 'ground', tile: [2, 2], res: [512, 512], range: [-30, 34], paint(c, e, r) { const g = .4 + e.wall * .6; box(c, 0, 0, 2, 2, shade('#57504b', g)); for (let j = 0; j < 8; j++) for (let i = 0; i < 5; i++) { const x = i * .4 + (j % 2) * .2; for (const o of [0, -2]) rbox(c, x + o + .012, j * .25 + .012, .376, .226, .03, shade(['#8f867d', '#9a9087', '#857c75', '#a0958a'][Math.floor(((i * 7 + j * 13) % 11) / 2.8)], g)); } for (let i = 0; i < 900; i++) ell(c, r() * 2, r() * 2, .004 + r() * .006, null, `rgba(${r() > .5 ? '220,210,200' : '30,26,24'},.16)`); } },
      { z: 0, name: 'subject', b: [-.36, 0, .36, 1.92], paint(c) { person(c); } },
      { z: -1.5, b: [-.75, .6, .75, 1.75], paint(c, e, r) { // leaves right in front of the lens
        const g = .4 + e.wall * .6; for (let i = 0; i < 16; i++) { const x = .36 + r() * .2, y = 1.18 + r() * .2, a = 1.8 + r() * 1.5, l = .07 + r() * .05; c.save(); c.translate(x, y); c.rotate(a); path(c, `M0 0 Q${l * .5} ${l * .34} ${l} 0 Q${l * .5} ${-l * .34} 0 0 Z`, shade(['#3f6b35', '#547f3d', '#6f9446'][i % 3], g)); line(c, [[0, 0], [l * .95, 0]], .0014, shade('#a8c07a', g)); c.restore(); } } },
    ],
  };

  /* ---------- street: motion ---------- */
  const street = {
    name: 'Street', cam: { x: .15, y: 1.25, D: 7 }, subjectZ: 0, bgZ: 7, moving: { v: 7, z: 0 }, pan: 7,
    envs: { day: { label: 'Afternoon', ev: 13, T: 5500 } },
    layers: [
      { abs: 100, opt: 1e5, b: [-90, -20, 90, 80], clamp: true, paint(c, e, r) { box(c, -90, -20, 180, 100, lg(c, 0, 50, 0, 0, '#5b9ad0', '#cfe2ea')); for (let i = 0; i < 90; i++) ell(c, r() * 180 - 90, 12 + r() * 40, 4 + r() * 7, .8 + r() * 1.6, 'rgba(242,242,240,.2)'); } },
      { z: 7, b: [-60, 0, 60, 12], paint(c, e, r) { // terraced houses
        const cols = ['#d98a6b', '#e2c27a', '#8fb0a9', '#c9675f', '#e6d9bd', '#7f97b8', '#b9c48e', '#d7a3a0']; let i = 0;
        for (let x = -60; x < 60; x += 4.6, i++) { const col = cols[(i * 5) % 8], h = 7.2 + (i * 37 % 10) * .16, w = 4.6; box(c, x, 0, w, h, lg(c, x, h, x, 0, col, shade(col, .84))); for (let y = .3; y < h; y += .22) line(c, [[x, y], [x + w, y]], .008, 'rgba(60,30,20,.09)'); box(c, x, 0, w, .5, shade('#8a8078', .9)); box(c, x, h - .25, w, .3, shade('#efe8da', .95)); box(c, x - .04, 0, .08, h, 'rgba(50,30,24,.35)'); poly(c, [[x, h], [x + w, h], [x + w, h + 1.6], [x, h + 1.6]], '#6b4a44');
          const win = (wx, wy, ww, wh) => { box(c, wx - .1, wy - .1, ww + .2, wh + .2, '#efe9dd'); box(c, wx, wy, ww, wh, lg(c, wx, wy + wh, wx + ww, wy, '#8fb3c4', '#3d5666')); poly(c, [[wx, wy + wh * .3], [wx + ww * .7, wy + wh], [wx + ww, wy + wh], [wx, wy]], 'rgba(230,240,242,.14)'); box(c, wx + ww / 2 - .025, wy, .05, wh, '#efe9dd'); box(c, wx, wy + wh * .55, ww, .05, '#efe9dd'); box(c, wx - .16, wy - .18, ww + .32, .1, '#cfc6b6'); };
          win(x + .55, 4.6, 1.0, 1.6); win(x + 2.95, 4.6, 1.0, 1.6); win(x + .5, 1.15, 1.5, 1.7);
          for (let k = 0; k < 14; k++) ell(c, x + .5 + r() * 1.5, 1.05 + r() * .22, .1, .08, ['#4d7a3c', '#6d9a48', '#d2515c', '#e4b23f'][Math.floor(r() * 4)]);
          const door = ['#2f5d50', '#8d2f34', '#28466b', '#d39a35'][i % 4]; box(c, x + 2.8, .1, 1.25, 2.55, '#efe9dd'); rbox(c, x + 2.92, .15, 1.0, 2.3, .03, door); for (const [dx, dy] of [[.12, .2], [.56, .2], [.12, 1.25], [.56, 1.25]]) box(c, x + 2.92 + dx, .15 + dy, .32, .85, 'rgba(0,0,0,.16)'); ell(c, x + 3.05, 1.2, .035, null, '#e3c46a'); box(c, x + 2.7, 0, 1.45, .16, '#b8afa4'); } } },
      { z: 5.2, b: [-24, 0, 24, 6], paint(c, e, r) { for (const x of [-13, -2.9, 9.6, 19]) { c.lineWidth = .1; line(c, [[x, 0], [x, 4.6]], .1, '#2c3438'); line(c, [[x, 0], [x, .7]], .2, '#2c3438'); rbox(c, x - .2, 4.55, .4, .6, .06, '#dcd6c2'); poly(c, [[x - .28, 5.15], [x + .28, 5.15], [x, 5.5]], '#2c3438'); } for (const x of [-8, 4.7, 14.5]) { box(c, x - .5, 0, 1, .5, '#8d8379'); box(c, x - .08, .4, .16, 1.6, '#5e4633'); for (let i = 0; i < 180; i++) { const a = r() * TAU, q = Math.sqrt(r()); ell(c, x + Math.cos(a) * q * .85, 2.5 + Math.sin(a) * q * .85, .09 + r() * .08, .07, ['#38602f', '#4f7d3b', '#76a14c'][Math.floor(r() * 3)], r() * 3); } } } },
      { z: 5, v: [-1.3, 0], b: [1.2, 0, 2.6, 2.1], paint(c) { c.save(); c.translate(1.9, 0); c.scale(-1, 1); line(c, [[0, .9], [.22, .46], [.16, .05]], .15, '#2d3550'); line(c, [[0, .9], [-.16, .48], [-.36, .12]], .15, '#242b42'); rbox(c, .1, 0, .28, .1, .04, '#e8e4da'); rbox(c, -.46, .05, .28, .1, .04, '#e8e4da'); path(c, 'M-.17 1.45 C-.24 1.2 -.22 .95 -.2 .82 L.2 .82 C.23 1 .22 1.3 .15 1.47 Z', '#b9474d'); line(c, [[.02, 1.36], [.12, 1.08], [.3, .98]], .09, '#9b363e'); ell(c, .32, .97, .045, null, '#c48a69'); ell(c, .02, 1.63, .1, .13, '#c48a69'); path(c, 'M-.1 1.6 C-.14 1.78 .02 1.82 .1 1.72 C.02 1.72 -.02 1.66 -.04 1.52 Z', '#3a261d'); rbox(c, .24, .62, .22, .3, .03, '#d9b36a'); c.restore(); } },
      { kind: 'ground', tile: [4, 7.6], res: [512, 1024], range: [-6.5, 7], paint(c, e, r) { // asphalt, kerb, pavement
        box(c, 0, 0, 4, 7.6, '#6d6c6e'); for (let i = 0; i < 9000; i++) ell(c, r() * 4, r() * 7.6, .008 + r() * .014, .01, r() > .5 ? 'rgba(200,200,200,.22)' : 'rgba(30,30,34,.25)'); }, },
      { kind: 'ground', tile: [4, 1], res: [512, 128], range: [-1.6, -1.45], paint(c) { box(c, 0, 0, 2.4, 1, '#dedbd0'); } },
      { kind: 'ground', tile: [1.2, 1.2], res: [256, 256], range: [3.4, 7.1], paint(c, e, r) { box(c, 0, 0, 1.2, 1.2, '#8c857c'); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) box(c, i * .6 + .012, j * .6 + .012, .576, .576, (i + j) % 2 ? '#b7afa4' : '#aea69b'); for (let i = 0; i < 300; i++) ell(c, r() * 1.2, r() * 1.2, .006, null, 'rgba(60,54,50,.2)'); } },
      { kind: 'ground', tile: [1, 1], res: [64, 64], range: [3.2, 3.4], paint(c) { box(c, 0, 0, 1, 1, '#c9c2b6'); box(c, .98, 0, .02, 1, '#8c857c'); } },
      { z: .02, b: [-1.4, 0, 1.4, .1], v: [7, 0], paint(c) { ell(c, 0, .03, 1.05, .03, 'rgba(20,20,26,.45)'); } },
      { z: .01, v: [7, 0], spin: [-.53, .34, -20.6], b: [-.9, -.03, -.16, .71], paint(c) { wheel(c, -.53, .34); } },
      { z: .01, v: [7, 0], spin: [.53, .34, -20.6], b: [.16, -.03, .9, .71], paint(c) { wheel(c, .53, .34); } },
      { z: 0, name: 'subject', v: [7, 0], b: [-.95, 0, .95, 1.95], paint(c) { rider(c); } },
    ],
  };
  function wheel(c, x, y) {
    c.beginPath(); c.arc(x, y, .325, 0, TAU); c.lineWidth = .036; c.strokeStyle = '#1c1c1f'; c.stroke(); c.beginPath(); c.arc(x, y, .3, 0, TAU); c.lineWidth = .014; c.strokeStyle = '#c9ccd0'; c.stroke();
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; line(c, [[x + Math.cos(a) * .02, y + Math.sin(a) * .02], [x + Math.cos(a + .18) * .295, y + Math.sin(a + .18) * .295]], .0045, '#c4c8cc'); }
    c.beginPath(); c.arc(x, y, .3, .3, .55); c.lineWidth = .03; c.strokeStyle = '#e3742f'; c.stroke(); ell(c, x, y, .028, null, '#8a8f95');
  }
  function rider(c) {
    const R = [-.53, .34], F = [.53, .34], B = [-.06, .3], S = [-.2, .86], H = [.38, .84];
    const tube = (a, b, w, s) => line(c, [a, b], w, s);
    // far leg
    line(c, [[-.17, .98], [.1, .72], [-.02, .44]], .13, '#1d2a44'); line(c, [[-.02, .44], [-.02, .42]], .08, '#c08461'); rbox(c, -.09, .36, .23, .075, .03, '#c9c5bb');
    tube(R, B, .026, '#1f6f78'); tube(R, [-.19, .8], .02, '#1f6f78'); tube(B, S, .036, '#2a8d98'); tube(B, [.4, .76], .042, '#2a8d98'); tube([-.18, .78], H, .034, '#34a0ab'); tube([.37, .92], [.42, .7], .042, '#2a8d98'); line(c, [[.42, .7], [.46, .52], F], .026, '#d9dcdf');
    ell(c, B[0], B[1], .085, null, 'rgba(0,0,0,0)'); c.beginPath(); c.arc(B[0], B[1], .085, 0, TAU); c.lineWidth = .014; c.strokeStyle = '#b9bdc2'; c.stroke(); line(c, [[-.06, .385], R], .008, '#33363a'); line(c, [[-.06, .215], [-.53, .3]], .008, '#33363a'); line(c, [[-.12, .42], [0, .18]], .022, '#d0d3d6'); box(c, .0, .16, .1, .025, '#2a2a2c'); box(c, -.18, .41, .1, .025, '#2a2a2c');
    rbox(c, -.32, .885, .25, .05, .025, '#5a3722'); line(c, [S, [-.21, .89]], .026, '#c7cacd'); line(c, [[.37, .92], [.4, .97], [.52, .96], [.55, .9]], .026, '#26282b');
    // courier bag, torso, near leg
    c.save(); c.translate(-.3, 1.3); c.rotate(.5); rbox(c, -.2, -.2, .34, .4, .05, '#d9562f'); box(c, -.2, .02, .34, .05, '#efe3cc'); rbox(c, -.15, -.15, .24, .13, .02, '#b8431f'); c.restore();
    path(c, 'M-.28 .96 C-.26 1.18 -.14 1.42 .06 1.52 C.18 1.54 .22 1.44 .18 1.36 C.08 1.22 -.02 1.1 -.04 .95 Z', lg(c, -.2, 1.4, .1, 1.05, '#ecd9a6', '#c9a55f'));
    line(c, [[-.25, 1.1], [.12, 1.47]], .03, '#3a3431'); line(c, [[-.18, .98], [.17, .74], [.07, .32]], .145, '#2b3d61'); line(c, [[-.18, 1.0], [.14, .78]], .03, 'rgba(150,175,215,.35)'); line(c, [[.07, .32], [.065, .27]], .075, '#c98d6a'); path(c, 'M-.02 .19 L.2 .19 Q.21 .24 .13 .26 L.1 .31 L.02 .31 Z', '#ebe6db'); box(c, -.02, .175, .22, .022, '#c94b36');
    line(c, [[.1, 1.43], [.3, 1.2], [.49, .99]], .088, '#d8bd80'); line(c, [[.12, 1.45], [.31, 1.23]], .02, 'rgba(255,244,210,.4)'); ell(c, .5, .975, .045, .04, '#c98d6a');
    // head and helmet
    line(c, [[.15, 1.48], [.2, 1.58]], .1, '#b87a58'); ell(c, .235, 1.66, .105, .125, '#cb9270'); path(c, 'M.33 1.66 L.365 1.63 L.33 1.615 Z', '#cb9270'); ell(c, .3, 1.675, .012, .016, '#20140f'); line(c, [[.29, 1.585], [.325, 1.592]], .009, '#7c3a30'); ell(c, .2, 1.645, .02, .032, '#b87a58'); path(c, 'M.1 1.68 C.1 1.6 .13 1.58 .16 1.6 L.17 1.7 Z', '#2f1e17');
    path(c, 'M.075 1.71 C.06 1.83 .16 1.9 .26 1.88 C.35 1.86 .4 1.78 .385 1.735 C.3 1.75 .18 1.72 .075 1.71 Z', lg(c, .1, 1.88, .3, 1.7, '#e9efef', '#a8bcc0')); for (const x of [.15, .215, .28]) line(c, [[x, 1.77], [x + .035, 1.845]], .018, '#48575b'); line(c, [[.2, 1.71], [.24, 1.54]], .012, '#2a2a2c');
  }

  /* ---------- coast: long exposure, dynamic range, front-to-back focus ---------- */
  const coast = {
    name: 'Lighthouse coast', cam: { x: 0, y: 1.05, D: 2.2 }, subjectZ: 0, bgD: 130,
    envs: { sunset: { label: 'Sunset', ev: 12, T: 5200, sky: 1.3, land: 1 }, contrast: { label: 'Into the sun', ev: 12, T: 5200, sky: 6, land: .16 }, twilight: { label: 'Twilight', ev: 5, T: 7000, dim: 1, sky: 1.2, land: 1 } },
    layers: [
      { abs: 100, opt: 1e5, gain: e => e.sky, lampEv: 14, b: [-110, -20, 110, 95], clamp: true, paint(c, e) {
        box(c, -110, -20, 220, 115, e.dim ? lg(c, 0, 62, 0, 0, '#26375f', '#4d5f8c', '#a98fa0', '#d9a58f') : lg(c, 0, 62, 0, 0, '#5476a6', '#93a7bd', '#e2bd96', '#efc083')); if (!e.dim) { box(c, -110, -20, 220, 115, rg(c, -26, 6, 46, 'rgba(240,214,150,.95)', 'rgba(240,196,128,.4)', 'rgba(240,190,120,0)')); ell(c, -26, 6.2, 2.1, null, '#fff3cf'); } } },
      { abs: 100, opt: 1e5, gain: e => e.sky, v: [.42, 0], b: [-260, 4, 260, 95], paint(c, e, r) { for (let i = 0; i < 90; i++) { const x = r() * 520 - 260, y = 11 + r() * 52, s = .5 + y / 50; for (let k = 0; k < 16; k++) { const dx = (r() - .5) * 26 * s, dy = (r() - .5) * 3.4 * s; ell(c, x + dx, y + dy, (2 + r() * 4) * s, (.5 + r() * .9) * s, e.dim ? `rgba(${70 + r() * 40},${72 + r() * 26},${108 + r() * 20},.2)` : (dy < 0 ? 'rgba(240,206,160,.17)' : 'rgba(142,130,146,.17)')); } } } },
      { abs: 420, b: [-520, 0, 520, 60], gain: .8, paint(c, e, r) { ridge(c, r, -520, -40, 14, 24, 16, 0, e.dim ? '#4a4f6e' : '#8a7f8c'); } },
      { abs: 130, b: [10, -1, 130, 40], gain: e => .75 * e.land, paint(c, e, r) { // headland and lighthouse
        const top = [[12, 0], [15, 5], [19, 7.6], [27, 9.2], [36, 11.5], [50, 14], [70, 18], [100, 22], [130, 25], [130, -1], [12, -1]]; smooth(c, top.slice(0, 9)); c.lineTo(130, -1); c.lineTo(12, -1); c.closePath(); c.save(); fill(c, lg(c, 0, 18, 0, 0, '#8b9160', '#8a6f58', '#4a3c38')); c.clip();
        for (let i = 0; i < 520; i++) { const x = 12 + r() * 116, y = r() * 20; poly(c, [[x, y], [x + 1 + r() * 2.6, y - .6 - r()], [x + 1.4 + r() * 2, y - 2 - r() * 3], [x - .3, y - 1.5 - r() * 2]], r() > .5 ? 'rgba(38,28,30,.3)' : 'rgba(224,170,122,.2)'); } c.restore();
        poly(c, [[25.4, 9], [30.6, 9], [29.6, 26], [26.4, 26]], lg(c, 25.4, 0, 30.6, 0, '#f0e2cc', '#e6dccd', '#8e8a92')); for (const y of [12, 18]) { const w = 2.6 - (y - 9) / 17; poly(c, [[28 - w, y], [28 + w, y], [28 + w - .18, y + 3], [28 - w + .18, y + 3]], lg(c, 25.4, 0, 30.6, 0, '#d2473a', '#b8362e', '#5f1f22')); }
        box(c, 25.7, 25.9, 4.6, .55, '#3a3436'); box(c, 26.7, 26.4, 2.6, 2.7, '#5b5558'); box(c, 26.95, 26.6, 2.1, 2.2, '#ffe9b0'); poly(c, [[26.3, 29], [29.7, 29], [28, 31.4]], '#a4322b'); for (let i = 0; i < 8; i++) line(c, [[25.8 + i * .63, 26.4], [25.8 + i * .63, 27.3]], .07, '#3a3436'); line(c, [[25.7, 27.3], [30.3, 27.3]], .08, '#3a3436');
        box(c, 32, 10.2, 7, 3.4, lg(c, 32, 0, 39, 0, '#e4d7c2', '#a39c98')); poly(c, [[31.4, 13.6], [39.6, 13.6], [38, 16], [33, 16]], '#8c3a30'); box(c, 33.4, 11.2, 1.1, 1.4, '#ffd58a'); box(c, 36.2, 11.2, 1.1, 1.4, '#ffd58a'); } },
      { kind: 'ground', gain: e => .9 * Math.sqrt(e.land), tile: [22, 22], res: [1024, 1024], range: [2.3, 1e6], fog: [.72, .5, .33, .0016], jit: [22, 22, .45], paint(c, e, r) { // sea, seen as repeating wave sets
        box(c, 0, 0, 22, 22, e.dim ? '#3f4c6c' : '#5f7488'); for (let i = 0; i < 1500; i++) { const x = r() * 22, y = r() * 22, w = .5 + r() * 2.2, k = r(), col = e.dim ? (k > .6 ? 'rgba(176,164,186,.5)' : 'rgba(26,34,58,.5)') : (k > .72 ? 'rgba(238,196,142,.62)' : k > .5 ? 'rgba(170,176,180,.5)' : 'rgba(34,52,70,.52)'); for (const ox of [0, -22, 22]) for (const oy of [0, -22, 22]) if (x + ox > -3 && x + ox < 25 && y + oy > -1 && y + oy < 23) { c.beginPath(); c.moveTo(x + ox - w / 2, y + oy); c.quadraticCurveTo(x + ox, y + oy + .24 + k * .2, x + ox + w / 2, y + oy); c.quadraticCurveTo(x + ox, y + oy + .08, x + ox - w / 2, y + oy); fill(c, col); } } } },
      { abs: 15, b: [-14, -1, 4, 3], gain: e => .75 * e.land, paint(c, e, r) { rocks(c, r, [[-9.4, 2.1, 1.7], [-7, 1.5, 1.1], [-5.6, .9, .6]]); } },
      { abs: 14.6, b: [-16, -.5, 6, 1.2], gain: .8, jit: [1.5, .22, .4], paint(c, e, r) { foam(c, r, -11.6, -4.6, .1, 150, .24, e.dim); } },
      { abs: 7.4, b: [-3, -1, 9, 2], gain: e => .7 * e.land, paint(c, e, r) { rocks(c, r, [[4.1, 1.1, .95], [2.8, .7, .55], [5.6, 1.2, .8]]); } },
      { abs: 7.2, b: [-4, -.5, 11, 1], gain: .75, jit: [1, .14, .4], paint(c, e, r) { foam(c, r, 1.9, 7, .05, 160, .14, e.dim); } },
      { kind: 'ground', gain: .7, tile: [9, 2.4], res: [1024, 256], range: [2.4, 4.6], jit: [3, .5, .5], paint(c, e, r) { for (let i = 0; i < 620; i++) { const y = Math.pow(r(), 1.5) * 2.2, x = r() * 9; for (const o of [0, -9, 9]) ell(c, x + o, y, .1 + r() * .3, .03 + r() * .08, e.dim ? 'rgba(196,198,214,.3)' : 'rgba(240,228,212,.34)'); } } },
      { kind: 'ground', gain: e => .75 * e.land, tile: [3, 3], res: [1024, 1024], range: [-8, 2.9], paint(c, e, r) { // pebble beach
        box(c, 0, 0, 3, 3, '#3f3836'); const cols = ['#8d8078', '#a3917f', '#6f6a70', '#b7a28c', '#5b5254', '#94817a', '#c2b3a2']; for (let i = 0; i < 1500; i++) { const x = r() * 3, y = r() * 3, a = r() * 3, s = .028 + r() * r() * .075, col = cols[Math.floor(r() * 7)]; for (const ox of [0, -3, 3]) for (const oy of [0, -3, 3]) if (x + ox > -.2 && x + ox < 3.2 && y + oy > -.2 && y + oy < 3.2) { ell(c, x + ox + s * .14, y + oy - s * .3, s, s * .74, 'rgba(18,14,16,.6)', a); ell(c, x + ox, y + oy, s, s * .72, col, a); ell(c, x + ox - s * .2, y + oy + s * .22, s * .55, s * .3, 'rgba(240,222,196,.2)', a); } } } },
      { z: 0, name: 'subject', b: [-1.4, -.1, .1, .75], gain: e => .85 * e.land, paint(c, e, r) { rocks(c, r, [[-.74, .52, .42], [-.36, .3, .2]]); for (const [x, y, s, col] of [[-.93, .31, .055, '#d9803e'], [-.55, .2, .045, '#c4567a']]) { c.save(); c.translate(x, y); c.beginPath(); for (let i = 0; i <= 50; i++) { const a = i / 50 * TAU + .3, q = s * (.48 + .52 * Math.pow(Math.abs(Math.cos(a * 2.5)), 1.6)); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } fill(c, col); for (let k = 0; k < 5; k++) for (let j = 1; j < 6; j++) { const a = k / 5 * TAU + .3; ell(c, Math.cos(a) * s * j * .15, Math.sin(a) * s * j * .15, .0028, null, 'rgba(255,230,200,.7)'); } c.restore(); } } },
    ],
  };
  function rocks(c, r, list) {
    for (const [x, w, h] of list) {
      const p = [], n = 9; for (let i = 0; i <= n; i++) { const q = i / n; p.push([x - w / 1.6 + q * w * 1.25, h * Math.pow(Math.sin(Math.PI * (q * .94 + .03)), .62) * (.86 + r() * .22) - .02]); } p[0][1] = p[n][1] = -.1;
      c.save(); smooth(c, p); c.closePath(); fill(c, lg(c, x - w * .6, h, x + w * .6, 0, '#c2a084', '#7d6a62', '#3b3235')); c.clip();
      for (let i = 0; i < 90; i++) { const a = x + (r() - .5) * w * 1.3, b = r() * h, s = w * .1; poly(c, [[a, b], [a + s * (r() + .3), b - s * r() * .5], [a + s * r(), b - s * (.4 + r())], [a - s * .3 * r(), b - s * .5]], r() > .45 ? 'rgba(30,22,26,.28)' : 'rgba(244,206,164,.17)'); }
      for (let i = 0; i < 260; i++) ell(c, x + (r() - .5) * w * 1.3, r() * h, w * .004 + r() * w * .006, null, r() > .5 ? 'rgba(240,220,196,.4)' : 'rgba(20,16,20,.4)');
      box(c, x - w, -.2, w * 2, h * .16 + .2, 'rgba(24,22,24,.5)'); c.restore();
    }
  }
  function foam(c, r, x0, x1, y, n, h, dim) { for (let i = 0; i < n; i++) { const q = r(); ell(c, x0 + r() * (x1 - x0), y + Math.pow(q, 2) * h * 2.4 - h * .3, .05 + r() * .22, .03 + r() * h * .4, dim ? `rgba(200,204,222,${.15 + r() * .3})` : `rgba(242,232,218,${.18 + r() * .4})`); } }

  /* ---------- lake: composition ---------- */
  const lake = {
    name: 'Mountain lake', cam: { x: 0, y: 1.7, D: 26 }, subjectZ: 0, bgD: 4000, boat: [3.2, .5, 26], horizonY: 0, peak: [-34, 33, 100],
    envs: { morning: { label: 'Morning', ev: 13, T: 5400 } },
    layers: [
      { abs: 100, opt: 1e5, b: [-140, -30, 140, 110], clamp: true, paint(c, e, r) { box(c, -140, -30, 280, 140, lg(c, 0, 70, 0, 0, '#6f9fc4', '#b9d2da', '#efdcc0')); for (let i = 0; i < 26; i++) { const x = r() * 280 - 140, y = 34 + r() * 50; for (let k = 0; k < 14; k++) ell(c, x + (r() - .5) * 26, y + (r() - .5) * 3, 3 + r() * 6, .7 + r() * 1.6, 'rgba(242,236,226,.16)'); } } },
      { abs: 100, opt: 1e4, b: [-140, 0, 140, 44], paint(c, e, r) {
        const m = (pts, a, b, snow) => { c.save(); c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); fill(c, lg(c, 0, 34, 0, 0, a, b)); c.clip(); for (let i = 0; i < 260; i++) { const x = r() * 280 - 140, y = r() * 40; poly(c, [[x, y], [x + 3 + r() * 3, y - 6 - r() * 5], [x + .6, y - 5]], r() > .5 ? 'rgba(60,72,98,.16)' : 'rgba(240,224,206,.14)'); } if (snow) for (const [px, py, s] of snow) { poly(c, [[px, py + 1], [px + s * .9, py - s * .8], [px + s * .5, py - s * .62], [px + s * .3, py - s * 1.1], [px, py - s * .6], [px - s * .3, py - s * 1.0], [px - s * .5, py - s * .55], [px - s * .95, py - s * .85]], '#eef0ef'); poly(c, [[px, py + 1], [px + s * .9, py - s * .8], [px + s * .5, py - s * .62], [px + s * .3, py - s * 1.1], [px + s * .06, py - s * .5]], 'rgba(120,140,176,.55)'); } c.restore(); };
        m([[-140, 0], [-140, 16], [-112, 24], [-88, 14], [-62, 22], [-34, 33], [-14, 19], [4, 25], [24, 14], [50, 22], [78, 29], [104, 17], [140, 26], [140, 0]], '#8c9ab4', '#b9bfc6', [[-34, 33, 11], [78, 29, 8], [-112, 24, 6], [4, 25, 6]]); m([[-140, 0], [-140, 8], [-96, 12], [-58, 7], [-20, 11], [20, 6], [60, 11], [110, 8], [140, 13], [140, 0]], '#66809a', '#93a6ae'); } },
      { abs: 220, b: [-320, -1, 320, 40], paint(c, e, r) { ridge(c, r, -320, 320, 12, 8, 6, -1, '#4e6a68'); for (let i = 0; i < 420; i++) { const x = r() * 640 - 320, h = 7 + r() * 11, w = h * .2, b = -.5, col = ['#2f4d4b', '#3a5a50', '#45685a'][Math.floor(r() * 3)]; for (let k = 0; k < 4; k++) { const y = b + h * (.12 + k * .21), q = w * (1 - k * .22); poly(c, [[x - q, y], [x + q, y], [x, y + h * .38]], col); } } } },
      { kind: 'ground', tile: [18, 18], res: [1024, 1024], range: [-40, 1e6], fog: [.52, .5, .44, .0022], jit: [18, 18, 1.2], paint(c, e, r) { box(c, 0, 0, 18, 18, '#7ba0ac'); for (let i = 0; i < 900; i++) { const x = r() * 18, y = r() * 18, w = .4 + r() * 1.8, k = r(); for (const ox of [0, -18, 18]) for (const oy of [0, -18, 18]) if (x + ox > -2 && x + ox < 20 && y + oy > -1 && y + oy < 19) ell(c, x + ox, y + oy, w / 2, .03 + k * .06, k > .55 ? 'rgba(226,224,206,.34)' : 'rgba(58,92,106,.36)'); } } },
      { abs: 26.05, b: [0, -1.3, 6.4, .06], paint(c) { c.globalAlpha = .5; poly(c, [[1.7, .04], [4.7, .04], [4.4, -.5], [2, -.5]], '#8f3c34'); ell(c, 3.05, -.75, .22, .42, '#6c5a34'); c.globalAlpha = 1; } },
      { abs: 26, name: 'subject', b: [.4, -.1, 6, 2.2], paint(c) { path(c, 'M1.5 .62 C1.8 .1 2.2 -.02 2.6 -.03 L4 -.03 C4.5 0 4.8 .2 5 .7 C4 .5 2.6 .48 1.5 .62 Z', lg(c, 0, .65, 0, -.05, '#d8453a', '#9c2822')); line(c, [[1.5, .62], [2.6, .49], [4, .5], [5, .7]], .06, '#efe0c4'); line(c, [[2.2, .62], [.6, .02]], .05, '#a8845a'); line(c, [[3.6, .62], [5.7, .02]], .05, '#a8845a'); path(c, 'M2.72 .5 C2.66 .85 2.76 1.16 2.95 1.2 C3.2 1.2 3.32 .9 3.3 .5 Z', '#dba63a'); line(c, [[2.9, 1.05], [2.62, .78], [2.35, .68]], .12, '#c18f2b'); ell(c, 2.98, 1.38, .13, .16, '#c48a69'); ell(c, 2.99, 1.49, .23, .05, '#d8c79c'); rbox(c, 2.86, 1.48, .26, .13, .05, '#d8c79c'); } },
      { kind: 'ground', y: .45, tile: [1.5, .9], res: [512, 512], range: [-26, -11], xr: [-2.1, -.6], paint(c, e, r) { for (let i = 0; i < 4; i++) { box(c, 0, i * .225, 1.5, .205, ['#a3886a', '#94795d', '#ad9374', '#8c7258'][i]); for (let k = 0; k < 10; k++) line(c, [[r() * .4, i * .225 + r() * .2], [.8 + r() * .7, i * .225 + r() * .2]], .006, 'rgba(60,42,30,.35)'); ell(c, .1, i * .225 + .1, .012, null, '#4a3a30'); ell(c, 1.4, i * .225 + .1, .012, null, '#4a3a30'); } } },
      { abs: 15, b: [-2.4, -.4, -.3, .9], paint(c) { box(c, -2.12, .25, 1.54, .2, '#6f5946'); for (const x of [-2.14, -.7]) { box(c, x, -.3, .16, 1.1, lg(c, x, 0, x + .16, 0, '#8f7558', '#54402f')); } } },
      { abs: 5.2, b: [-4.4, -.4, 5, 1.9], paint(c, e, r) { for (let i = 0; i < 120; i++) { const x = r() > .5 ? 2.2 + r() * 2.2 : -4.2 + r() * 1.2, h = .5 + r() * .9, l = (r() - .4) * .3; c.beginPath(); c.moveTo(x, -.3); c.quadraticCurveTo(x, h * .6, x + l, h); c.lineWidth = .012 + r() * .012; c.strokeStyle = ['#4f6a35', '#6d8440', '#95954d', '#3c5530'][Math.floor(r() * 4)]; c.stroke(); if (r() > .72) ell(c, x + l, h, .022, .09, '#6b4428', -l * .6); } } },
    ],
  };

  /* ---------- metering traps ---------- */
  const back = (g) => ({ abs: 100, opt: 1e5, b: [-90, -40, 90, 80], clamp: true, paint: g });
  const snow = {
    name: 'White fox on snow', cam: { x: .16, y: .47, D: 3.8 }, subjectZ: 0, bgZ: 14, focus: [.47, .52], envs: { day: { label: 'Bright overcast', ev: 14, T: 5800 } },
    layers: [
      back((c) => box(c, -90, -40, 180, 120, lg(c, 0, 40, 0, 0, '#d3dde4', '#eaeeef'))),
      { z: 22, b: [-34, -1, 34, 14], paint(c, e, r) { ridge(c, r, -34, 34, 4, 3, 2, -1, '#e2e9ec'); for (let i = 0; i < 70; i++) { const x = r() * 68 - 34, h = 2 + r() * 4; for (let k = 0; k < 3; k++) { const y = 1.4 + h * k * .24, q = h * .2 * (1 - k * .25); poly(c, [[x - q, y], [x + q, y], [x, y + h * .42]], '#8ea5a8'); smooth(c, [[x - q * .74, y + h * .11], [x - q * .3, y + h * .15], [x, y + h * .1], [x + q * .3, y + h * .15], [x + q * .7, y + h * .12], [x, y + h * .43]], true); fill(c, '#e6ecec'); } } } },
      { kind: 'ground', tile: [3, 3], res: [512, 512], range: [-9, 24], fog: [.8, .85, .87, .02], paint(c, e, r) { box(c, 0, 0, 3, 3, '#e6ecee'); for (let i = 0; i < 260; i++) ell(c, r() * 3, r() * 3, .1 + r() * .3, .02 + r() * .06, r() > .5 ? 'rgba(244,244,242,.5)' : 'rgba(176,196,210,.28)'); } },
      { z: 0, name: 'subject', b: [-.6, -.05, .7, 1], paint(c, e, r) { ell(c, .08, .02, .4, .035, 'rgba(120,146,168,.5)'); critter(c, r, { body: '#eceef0', dark: '#b7c4ce', light: '#f4f4f2', inner: '#cfaea4', eye: '#2a1d12', nose: '#17171a', tail: 'fox' }); } },
    ],
  };
  const cat = {
    name: 'Black cat, dark doorway', cam: { x: .16, y: .47, D: 3.8 }, subjectZ: 0, bgZ: .9, focus: [.47, .52], envs: { day: { label: 'Open shade', ev: 10, T: 5800 } },
    layers: [
      { z: .9, b: [-4, -.4, 4, 4], clamp: true, paint(c, e, r) { box(c, -4, -.4, 8, 4.4, '#211d1f'); for (let y = -.4, j = 0; y < 4; y += .2, j++) for (let x = -4 - (j % 2) * .25; x < 4; x += .5) box(c, x + .012, y + .012, .476, .176, ['#2c2426', '#33292a', '#271f22', '#2f2729'][Math.floor(r() * 4)]); box(c, -.5, -.4, 1.5, 3.2, '#15191d'); box(c, -.4, -.4, 1.3, 3.1, lg(c, -.4, 0, .9, 0, '#26333a', '#18222a')); for (const x of [-.28, .34]) for (const y of [.15, 1.4]) { rbox(c, x, y, .46, 1.05, .02, '#1a252c'); line(c, [[x, y], [x, y + 1.05], [x + .46, y + 1.05]], .014, '#33454e'); } ell(c, .8, 1.05, .035, null, '#8d7440'); } },
      { kind: 'ground', tile: [1.6, 1.6], res: [512, 512], range: [-9, .9], paint(c, e, r) { box(c, 0, 0, 1.6, 1.6, '#16161a'); for (let j = 0; j < 2; j++) box(c, .01, j * .8 + .01, 1.58, .78, j ? '#2a2a30' : '#25252b'); for (let i = 0; i < 900; i++) ell(c, r() * 1.6, r() * 1.6, .005 + r() * .006, null, 'rgba(90,92,104,.24)'); } },
      { z: 0, name: 'subject', b: [-.6, -.05, .7, 1], paint(c, e, r) { ell(c, .08, .02, .36, .03, 'rgba(4,4,6,.7)'); critter(c, r, { body: '#1b1a1e', dark: '#0c0b0e', light: '#3c3a44', inner: '#4a3034', eye: '#b9c24a', nose: '#2c2226', tail: 'cat', slit: 1 }); } },
    ],
  };
  function critter(c, r, o) { // seated animal, facing the camera
    const fox = o.tail === 'fox';
    const strands = (x0, y0, x1, y1, n) => { c.save(); for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), l = .008 + r() * .014; c.globalAlpha = .12 + r() * .26; line(c, [[x, y], [x + (r() - .5) * .006, y - l]], .0012, r() > .5 ? o.light : o.dark); } c.restore(); };
    const fur = (pts, n) => { c.save(); smooth(c, pts, true); fill(c, o.body); c.clip(); const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); box(c, x0, y0, x1 - x0, y1 - y0, lg(c, x0, y1, x1, y0, o.light, o.body, o.body, o.dark)); strands(x0, y0, x1, y1 + .02, n); c.restore(); };
    if (fox) fur([[.1, .02], [.3, -.01], [.47, .04], [.55, .15], [.5, .26], [.4, .24], [.32, .14], [.2, .13]], 900); else { c.beginPath(); c.moveTo(.16, .05); c.bezierCurveTo(.36, -.01, .47, .1, .37, .25); c.lineWidth = .046; c.strokeStyle = o.body; c.stroke(); c.beginPath(); c.moveTo(.17, .062); c.bezierCurveTo(.35, .01, .45, .1, .357, .25); c.lineWidth = .009; c.strokeStyle = o.light; c.stroke(); }
    fur([[-.12, .0], [.05, -.01], [.2, .0], [.255, .1], [.225, .27], [.15, .43], [.09, .54], [-.06, .54], [-.115, .4], [-.135, .2]], 2600);
    ell(c, .165, .12, .085, .12, rg(c, .165, .12, .12, 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', fox ? 'rgba(110,134,156,.16)' : 'rgba(0,0,0,.5)'));
    // front legs, separated by shadow
    path(c, 'M-.004 .3 L-.016 .02 L.034 .02 L.02 .3 Z', fox ? 'rgba(96,122,146,.55)' : 'rgba(0,0,0,.7)'); path(c, 'M.115 .22 Q.142 .1 .125 .0 L.108 .0 Q.118 .1 .1 .22 Z', fox ? 'rgba(96,122,146,.4)' : 'rgba(0,0,0,.6)');
    for (const x of [-.066, .074]) { ell(c, x, .018, .05, .026, o.body); ell(c, x - .008, .024, .034, .014, o.light); for (const q of [-.014, .012]) line(c, [[x + q, .03], [x + q, .006]], .0022, o.dark); }
    for (const s of [-1, 1]) { const X = q => .01 + s * q; path(c, `M${X(.03)} .755 Q${X(.085)} .87 ${X(.128)} .9 Q${X(.158)} .82 ${X(.148)} .67 Z`, s < 0 ? o.body : o.dark); path(c, `M${X(.064)} .765 Q${X(.1)} .84 ${X(.122)} .862 Q${X(.138)} .8 ${X(.13)} .7 Z`, o.inner); }
    if (fox) fur([[-.17, .605], [-.15, .7], [-.09, .775], [.01, .795], [.11, .775], [.17, .7], [.19, .605], [.12, .565], [.06, .52], [.01, .505], [-.04, .52], [-.1, .565]], 2000); else fur([[-.145, .625], [-.13, .725], [-.07, .775], [.01, .787], [.09, .775], [.15, .725], [.165, .625], [.12, .55], [.01, .515], [-.1, .55]], 2000);
    ell(c, .01, .567, fox ? .042 : .05, fox ? .05 : .034, rg(c, .01, .567, .05, o.light, o.light, o.body)); path(c, 'M-.009 .588 L.029 .588 L.01 .57 Z', o.nose); line(c, [[.01, .572], [.01, .556], [-.012, .546]], .004, o.nose); line(c, [[.01, .556], [.032, .546]], .004, o.nose);
    for (const s of [-1, 1]) { const x = .01 + s * .062; ell(c, x, .652, .026, .021, o.dark); ell(c, x, .652, .021, .018, o.eye); ell(c, x, .652, o.slit ? .0055 : .011, .015, '#08080a'); ell(c, x - .006, .659, .0045, null, '#f2f2ee'); for (let k = 0; k < 4; k++) line(c, [[.01 + s * .04, .572 - k * .007], [.01 + s * (.19 + k * .004), .598 - k * .026]], .0018, o.slit ? '#8b8a92' : '#c4ccd2'); }
  }
  const stage = {
    name: 'Singer in a spotlight', cam: { x: .3, y: 1.42, D: 4.2 }, subjectZ: 0, bgZ: 3, focus: [.332, .335], envs: { show: { label: 'Stage light', ev: 9, T: 5200 } },
    layers: [
      { z: 3, b: [-9, -1, 9, 8], clamp: true, gain: .1, paint(c) { box(c, -9, -1, 18, 9, '#5c2028'); for (let i = -30; i < 30; i++) box(c, i * .3, -1, .3, 9, lg(c, i * .3, 0, i * .3 + .3, 0, 'rgba(12,2,6,.75)', 'rgba(190,60,64,.35)', 'rgba(12,2,6,.7)')); } },
      { kind: 'ground', tile: [1.6, .4], res: [256, 128], range: [-9, 3], gain: .12, paint(c) { box(c, 0, 0, 1.6, .4, '#4a3324'); box(c, 0, .38, 1.6, .02, '#1c110a'); } },
      { z: .2, b: [-1.2, 0, 1.2, 6], paint(c) { poly(c, [[-.75, 0], [.75, 0], [1.1, 6], [.6, 6]], 'rgba(230,220,200,.03)'); } },
      { z: 0, name: 'subject', b: [-.36, 0, .36, 1.92], paint(c) { person(c, { coat: '#3f5f8f', coatD: '#243a5e', coatL: '#6d8fc0', hat: '#6d2f4a', hatD: '#421a2c', hatL: '#94506e', scarf: '#cfc4a8', scarfD: '#95896a', scarfL: '#e8dfc8' }); } },
      { z: -.35, b: [-.5, 0, .5, 1.5], paint(c) { line(c, [[.2, 0], [.2, 1.36]], .022, '#5b5f66'); line(c, [[.2, 1.36], [.075, 1.475]], .024, '#4a4d54'); ell(c, .062, 1.487, .032, null, '#8a8f98'); ell(c, .054, 1.496, .014, null, '#c2c6cc'); } },
    ],
  };

  Lab.scenes = { market, street, coast, lake, snow, cat, stage };
})();
