/* Walks the whole course against the live simulation. Open the site, then in the browser console run:
 *   const s = document.createElement('script'); s.src = 'tests/walkthrough.js'; document.head.append(s);
 *   s.onload = async () => console.table(await walkthrough());
 * It checks that no exercise is already solved at the start, that every exercise and mission can be
 * solved with the controls on the page, and that nothing throws. It does not save progress. */
window.walkthrough = async (only) => {
  const P = Lab.presets, wait = ms => new Promise(r => setTimeout(r, ms)), out = [], errors = [];
  const onErr = e => errors.push(e.message); addEventListener('error', onErr);
  const lamp = o => ({ lamp: o });
  const SOLVE = {
    light: [{ stops: 0 }, { stops: 2 }, { stops: 3 }, { env: 'night' }],
    exposure: [{ ap: '2.8', sh: '1/250' }, { ap: '11', sh: '1/15' }, { ap: '1.4', sh: '1/2000', iso: '200' }, { ap: '11', sh: '1/1000', iso: '6400' }],
    aperture: [{ ap: '1.4' }, { ap: '16' }, { ap: '7.1' }],
    shutter: [{ sh: '1/1000' }, { sh: '1/4000' }, { sh: '1/15' }, { sh: '1/40', pan: true }],
    iso: [{ iso: '100', look: 'face' }, { iso: '1250' }, { iso: '12800', look: 'face' }, { ap: '1.4', iso: '800' }],
    focus: [{ S: 2.4 }, { S: 0.9 }, { S: 36 }, { S: 2.4, ap: '5.6' }],
    metering: [{ scene: 'snow', ec: 6 }, { scene: 'cat', ec: -9 }, { scene: 'stage', meter: 'spot', ec: 2 }],
    histogram: [{ zebra: true }, { sh: '1/15' }, { sh: '1/60' }, { env: 'contrast', sh: '1/60' }],
    modes: [{ mode: 'A', ap: '2', light: -9 }, { mode: 'S', sh: '1/1000', light: -9 }, { mode: 'S', sh: '1/1000', light: -9, iso: '800' }, { mode: 'M', ap: '4', sh: '1/250', light: -9 }],
    perspective: [{ f: 135 }, { dolly: true, f: 24, D: 24 / 85 * 2.4 }, { dolly: true, f: 135, D: 135 / 85 * 2.4 }, [{ studio: 1, f: 24 }, { studio: 1, f: 85 }]],
    colour: [{ illum: 'tungsten', wb: 3000 }, { illum: 'shade', wb: 8000 }, { illum: 'tube', wb: 4100, tint: .14 }, { illum: 'sun', wb: 7500 }],
    composition: [{ roll: 0 }, { roll: 0, ax: -.05, ay: -.13 }, { roll: 0, camY: 3, ax: 0, ay: -.12, f: 26 }, { roll: 0, f: 100, ax: .12, ay: -.13 }],
    hyperfocal: [{ look: 'near' }, { ap: '16', S: 1.6 }, { ap: '11', S: 1.9 }, [{ look: 'far', ap: '22' }, { look: 'far', ap: '8' }]],
    'long-exposure': [{ sh: '1s' }, { support: 'tripod' }, { support: 'tripod', nd: 6, sh: '2s' }, { support: 'tripod', nd: 10, sh: '30s' }],
    flash: [{ sh: '1/125' }, { sh: '1/125', flash: 1 }, [{ flash: 1, sh: '1/125' }, { flash: 1, sh: '1/30' }], { flash: 2, sh: '1/500' }],
    lighting: [lamp({ az: 0, el: 45 }), lamp({ az: 50, el: 42 }), lamp({ az: 90, el: 10, fill: .03 }), lamp({ size: 1.5, dist: 1.2 }), lamp({ dist: .6 })],
    'dynamic-range': [{ sh: '1/400' }, { sh: '1/30' }, { frames: 3, spacing: 3, sh: '1/125' }, { frames: 3, local: .95 }],
    editing: [{ edit: { highlights: -1 } }, { edit: { shadows: .5 } }, { jpeg: 1, edit: { highlights: -1 } }, { edit: { exposure: -.4, highlights: -1, shadows: .6, contrast: .1 } }],
  };
  const MISSION = {
    'mission-freeze': { sh: '1/1000', ap: '2.8', iso: '100' }, 'mission-portrait': { f: 85, D: 2.4, S: 2.4, ap: '1.4', sh: '1/125', iso: '200' }, 'mission-pan': { pan: true, sh: '1/30', ap: '16', iso: '100' },
    'mission-landscape': { S: 1.9, ap: '11', sh: '1/30', iso: '100', support: 'tripod' }, 'mission-silk': { support: 'tripod', nd: 10, sh: '30s', ap: '11', iso: '100' }, 'mission-flash': { iso: '800', ap: '5.6', sh: '1/15', flash: 1 },
  };
  const put = (cam, o) => { cam.reset(); const p = P(o); for (const k in p) { if (k === 'lamp' || k === 'edit') Object.assign(cam.st[k], p[k]); else cam.st[k] = p[k]; } if (o.scene) { const sc = Lab.scenes[o.scene]; cam.st.env = Object.keys(sc.envs)[0]; cam.st.D = cam.st.S = sc.cam.D; cam.st.camY = sc.cam.y; [cam.st.mx, cam.st.my] = sc.focus || []; } cam.paint(); return cam.last(); };
  const keep = localStorage.getItem('exposure-lab-progress');
  for (const l of [...Lab.lessons, ...Lab.missions]) {
    if (only && !only.includes(l.id)) continue;
    location.hash = l.id; await wait(260); const cam = Lab.current(), row = { id: l.id, start: '', result: '', ms: 0 };
    try {
      let t0 = performance.now(); cam.paint(); row.ms = Math.round(performance.now() - t0); let { m, s } = cam.last();
      if (l.tasks) {
        row.start = l.tasks.map(t => (t[1](cam.st, m, s, {}) ? 'SOLVED' : '·')).join(' ');
        row.result = l.tasks.map((t, i) => { const mem = {}; let good = false; for (const o of [].concat(SOLVE[l.id][i])) { const r = put(cam, o); good = !!t[1](cam.st, r.m, r.s, mem); } return good ? 'ok' : 'FAIL ' + JSON.stringify({ off: +cam.last().m.offset.toFixed(2), ev: +cam.last().m.ev.toFixed(2), hi: cam.last().m.hi, lo: cam.last().m.lo, fl: cam.last().m.flashEv }); }).join(' ');
      } else {
        row.start = l.checks.map(c => (c[1](cam.st, m, s) ? 'pass' : '·')).join(' '); const r = put(cam, MISSION[l.id]);
        row.result = l.checks.map(c => (c[1](cam.st, r.m, r.s) ? 'ok' : 'FAIL ' + c[2](cam.st, r.m, r.s))).join(' ');
        l.checks.forEach(c => c[2] && c[2](cam.st, r.m, r.s));
      }
      const g = Lab.sim.gl.getError(); if (g) row.result += ' GL' + g;
    } catch (e) { row.result = 'THREW ' + e.message; }
    out.push(row);
  }
  if (keep == null) localStorage.removeItem('exposure-lab-progress'); else localStorage.setItem('exposure-lab-progress', keep);
  removeEventListener('error', onErr); if (errors.length) out.push({ id: 'errors', result: errors.join(' | ') }); return out;
};
