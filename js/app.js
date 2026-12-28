/* Exposure Lab: pages, progress and the course map. */
(function () {
  'use strict';
  const Lab = window.Lab, { h } = Lab, S = Lab.scale, main = document.getElementById('main');
  const all = [...Lab.lessons, ...Lab.missions], byId = Object.fromEntries(all.map(l => [l.id, l]));

  /* ---------- progress, kept in this browser ---------- */
  const KEY = 'exposure-lab-progress';
  let prog = { t: {}, q: {}, m: {} };
  try { prog = Object.assign(prog, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* private mode: progress lasts until the tab closes */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prog)); } catch (e) { /* same */ } count(); };
  const parts = l => (l.checks ? [prog.m[l.id] ? 1 : 0, 1] : [Object.keys(prog.t[l.id] || {}).length + Object.keys(prog.q[l.id] || {}).length, l.tasks.length + l.quiz.length]);
  const done = l => { const [a, b] = parts(l); return a >= b; };
  const count = () => { document.getElementById('count').textContent = all.filter(done).length + ' of ' + all.length + ' done'; };

  /* black or white text, whichever reads better on a patch */
  const lum = hex => { const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const inkOn = hex => (1.05 / (lum(hex) + .05) > (lum(hex) + .05) / .0555 ? '#ffffff' : '#121212');
  const paint = (el, l) => { el.style.setProperty('--p', l.colour); el.style.setProperty('--pt', inkOn(l.colour)); return el; };
  const TICK = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.4 3.4L13 4.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  let cam = null;
  const mount = (host, cfg) => {
    const left = h('div', { class: 'camera' }), side = h('div', { class: 'side' }); host.append(left, side);
    cam = Lab.camera(left, cfg); side.append(cam.panel); return { left, side };
  };

  /* ---------- home ---------- */
  function home(toMap) {
    document.title = 'Exposure Lab';
    const next = all.find(l => !done(l)) || all[0], begun = all.some(l => parts(l)[0]);
    const bench = h('div', { class: 'bench' });
    main.append(h('section', { class: 'band hero' }, h('div', { class: 'intro' }, h('h1', {}, 'Learn photography on a camera you can’t break'), h('div', {}, h('p', {}, 'Eighteen lessons and six missions, from your first exposure to flash, studio light and RAW editing. The camera below works: move a dial and it recalculates the photo.'), h('a', { class: 'go', href: '#' + next.id }, begun ? 'Continue: ' + next.title : 'Start with light and stops'))), bench));
    const { side } = mount(bench, { set: { scene: 'market', env: 'dusk', f: 85, ap: '2', sh: '1/125', iso: '400', support: 'hand' }, controls: ['ap', 'sh', 'iso', 'env'], read: (s, m) => [['Exposure', Math.abs(m.offset) < .4 ? 'about right' : Lab.fmt.signed(m.offset) + ' stops'], ['Background blur', m.bgBlur > 2.5 ? 'lights melt into discs' : m.bgBlur > .9 ? 'soft' : 'recognisable'], ['Your hands', m.shake < .034 ? 'steady enough' : 'shaking the photo']] });
    side.prepend(h('p', { class: 'try' }, 'Try f/11. Then make the photo bright again without shaking it.'));
    const chart = h('div', { class: 'chart' });
    Lab.levels.forEach((lv, i) => {
      chart.append(h('div', { class: 'lvl' }, h('h3', {}, lv.name), h('p', {}, lv.line)));
      all.filter(l => l.level === i).forEach(l => { const [a, b] = parts(l), d = a >= b; chart.append(paint(h('a', { class: 'patch', href: '#' + l.id }, h('span', {}, l.title), h('small', {}, d ? h('i', { class: 'tick', html: TICK }) : null, d ? 'Done' : a ? a + ' of ' + b : l.checks ? l.checks.length + ' checks' : l.tasks.length + ' things to try')), l)); });
    });
    const map = h('section', { class: 'band map', id: 'coursemap' }, h('h2', {}, 'The course is a colour chart'), h('p', {}, 'Photographers put a chart like this in the first frame of a shoot to check colour. Work along the rows, or jump to the patch you need.'), chart);
    main.append(map, h('section', { class: 'band about' }, h('div', {}, h('h2', {}, 'What the camera calculates'), h('p', {}, 'Every photo here is computed, not picked from a set of pre-made images. The scenes are painted, but the camera is modelled on a full-frame sensor, 36 × 24 mm.')), h('ul', {}, h('li', {}, h('b', {}, 'Blur'), ' comes from the lens equation, with each object at a real distance in metres.'), h('li', {}, h('b', {}, 'Motion'), ' comes from real speeds. The courier rides at 7 m/s.'), h('li', {}, h('b', {}, 'Noise'), ' comes from counting photons at random, so it depends on light as well as ISO.'), h('li', {}, h('b', {}, 'Studio shadows'), ' are traced from the lamp’s position and size.')), h('div', {}, h('h2', {}, 'What it leaves out'), h('p', {}, 'Lens flaws, autofocus speed and the exact noise of any one camera. Your own camera will differ by a fraction of a stop here and there, so treat the numbers as starting points.'))));
    if (toMap) for (const t of [0, 160]) setTimeout(() => map.isConnected && map.scrollIntoView(), t); // again once the camera has its final height
  }

  /* ---------- lesson ---------- */
  const top = l => h('header', { class: 'band top' }, h('div', {}, h('p', {}, h('a', { href: '#map' }, Lab.levels[l.level].name)), h('h1', {}, l.title)), h('p', { class: 'idea' }, l.idea));
  const pager = l => { const i = all.indexOf(l), a = all[i - 1], b = all[i + 1], card = (x, t) => paint(h('a', { href: '#' + x.id }, h('small', {}, t), h('span', {}, x.title)), x); return h('nav', { class: 'band pager', 'aria-label': 'Lessons' }, a ? card(a, 'Previous') : h('span'), b ? card(b, 'Next') : h('a', { href: '#map', class: 'plain' }, h('small', {}, 'Finished'), h('span', {}, 'Back to the course map'))); };
  const facts = l => h('table', { class: 'facts' }, h('tbody', {}, l.facts.map(([a, b]) => h('tr', {}, h('th', { scope: 'row' }, a), h('td', {}, b)))));

  function lesson(l) {
    document.title = l.title + ' · Exposure Lab';
    const page = paint(h('article', { class: 'lesson' }), l), bench = h('div', { class: 'bench' }); main.append(page);
    page.append(top(l), h('section', { class: 'band work' }, bench));
    const got = prog.t[l.id] = prog.t[l.id] || {}, mem = l.tasks.map(() => ({}));
    const list = h('ol', { class: 'tasks' }), live = h('p', { class: 'sr', 'aria-live': 'polite' }), msg = h('p', { class: 'cheer' });
    const items = l.tasks.map(([t], i) => { const li = h('li', {}, h('i', { class: 'tick', html: TICK }), h('span', {}, t)); list.append(li); return li; });
    const show = () => { items.forEach((li, i) => li.classList.toggle('ok', !!got[i])); const n = Object.keys(got).length; msg.textContent = n >= l.tasks.length ? 'All done. Read why it works, then take the quiz.' : ''; };
    let armed = false; // the starting position never counts as an answer
    const cfg = Object.assign({}, l.cam, { onState: (st, m, s) => { if (!armed) { armed = true; l.tasks.forEach((t, i) => { try { t[1](st, m, s, mem[i]); } catch (e) { /* first frame */ } }); return; } let hit = false; l.tasks.forEach(([t, test], i) => { if (test(st, m, s, mem[i]) && !got[i]) { got[i] = 1; hit = true; live.textContent = 'Done: ' + t; } }); if (hit) { save(); show(); } } });
    const { side } = mount(bench, cfg);
    const tools = h('div', { class: 'tools' }, h('button', { type: 'button', onclick: () => cam.reset && cam.reset() }, 'Reset camera'));
    if (l.cam.before) { const b = h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { cam.st.before = !cam.st.before; b.setAttribute('aria-pressed', !!cam.st.before); cam.change(); } }, 'Show before'); tools.append(b); }
    side.prepend(h('div', { class: 'todo' }, h('h2', {}, 'Try this'), list, msg, live)); side.append(tools); show();
    page.append(h('section', { class: 'band text' }, h('div', { class: 'prose', html: l.body }), h('aside', {}, h('h2', {}, 'Worth remembering'), facts(l), h('h2', {}, 'With your own camera'), h('p', {}, l.field))));
    page.append(quiz(l), pager(l));
  }

  function quiz(l) {
    const got = prog.q[l.id] = prog.q[l.id] || {}, sec = h('section', { class: 'band quiz' }, h('h2', {}, 'Check yourself')), wrap = h('div', { class: 'qs' });
    l.quiz.forEach(([q, opts, right, why], i) => {
      const note = h('p', { class: 'why', 'aria-live': 'polite' }), box = h('fieldset', {}, h('legend', {}, q)), bs = opts.map((o, k) => h('button', { type: 'button', onclick: () => pick(k) }, o));
      const pick = k => { const good = k === right; bs.forEach((b, j) => { b.classList.toggle('right', good && j === right); b.classList.toggle('wrong', !good && j === k); }); note.textContent = (good ? 'Right. ' : 'Not quite. Try another. ') + (good ? why : ''); if (good && !got[i]) { got[i] = 1; save(); } };
      box.append(h('div', { class: 'opts' }, bs), note); if (got[i]) pick(right); wrap.append(box);
    });
    sec.append(wrap); return sec;
  }

  /* ---------- mission ---------- */
  function mission(l) {
    document.title = l.title + ' · Exposure Lab';
    const page = paint(h('article', { class: 'lesson mission' }), l), bench = h('div', { class: 'bench' }); main.append(page);
    page.append(top(l), h('section', { class: 'band work' }, bench));
    const { side } = mount(bench, l.cam);
    const sheet = h('div', { class: 'sheet' }), empty = h('p', { class: 'none' }, 'No photos yet. Set the camera, then take one.'), say = h('p', { class: 'verdict', 'aria-live': 'polite' });
    const shutter = h('button', { type: 'button', class: 'shutter' }, h('i'), 'Take the photo');
    let n = 0;
    shutter.addEventListener('click', () => {
      if (!cam.thumb) return; const pic = cam.thumb(480), { m, s } = cam.last(), st = cam.st; empty.remove(); n++;
      const view = page.querySelector('.view'); view.classList.remove('snap'); void view.offsetWidth; view.classList.add('snap');
      const res = l.checks.map(([t, test, tip]) => { const good = !!test(st, m, s); return [typeof t === 'function' ? t() : t, good, good ? '' : tip(st, m, s)]; }), pass = res.every(r => r[1]);
      say.textContent = pass ? 'The client is happy. Mission complete.' : res.filter(r => r[1]).length + ' of ' + res.length + ' checks passed. Look at the notes under the photo and shoot again.';
      say.classList.toggle('pass', pass);
      sheet.prepend(h('figure', { class: pass ? 'pass' : '' }, pic, h('figcaption', {}, h('b', {}, 'Frame ' + n), ` ${S.T_LABEL[st.sh]} · f/${S.F_LABEL[st.ap]} · ISO ${S.I_LABEL[st.iso]} · ${st.f} mm`), h('ul', {}, res.map(([t, g, tip]) => h('li', { class: g ? 'ok' : 'no' }, h('i', { class: 'tick', html: g ? TICK : '' }), h('span', {}, t, tip ? h('small', {}, tip) : null))))));
      pic.setAttribute('role', 'img'); pic.setAttribute('aria-label', 'Your frame ' + n); if (pass && !prog.m[l.id]) { prog.m[l.id] = 1; save(); }
    });
    side.prepend(h('div', { class: 'todo' }, h('h2', {}, 'The brief'), h('ol', { class: 'tasks brief' }, l.checks.map(([t]) => h('li', {}, h('i', { class: 'tick' }), h('span', {}, typeof t === 'function' ? t() : t)))), h('details', {}, h('summary', {}, 'Give me a hint'), h('p', {}, l.hint))));
    side.append(shutter, say, h('div', { class: 'tools' }, h('button', { type: 'button', onclick: () => cam.reset && cam.reset() }, 'Reset camera')));
    page.append(h('section', { class: 'band roll' }, h('h2', {}, 'Contact sheet'), empty, sheet), pager(l));
  }

  /* ---------- routing ---------- */
  function go() {
    if (cam) { cam.destroy(); cam = null; }
    main.textContent = ''; const id = location.hash.slice(1), l = byId[id];
    if (l) (l.checks ? mission : lesson)(l); else home(id === 'map');
    if (id !== 'map') scrollTo(0, 0); count();
  }
  addEventListener('hashchange', () => { go(); main.focus({ preventScroll: true }); });
  Lab.current = () => cam; go();
})();
