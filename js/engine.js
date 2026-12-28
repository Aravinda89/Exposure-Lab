/* Exposure Lab: the virtual camera.
 *
 * A scene is a stack of painted layers, each at a real distance in metres.
 * For every pixel on a 36 x 24 mm sensor the layer shader gathers light through
 * the aperture (depth of field), across the time the shutter is open (motion and
 * camera shake) and composites the layers in linear light. A second shader then
 * exposes that light: ISO noise, clipping, white balance and tone.
 */
(function () {
  'use strict';
  const Lab = (window.Lab = window.Lab || {});

  const SENSOR_W = 36, SENSOR_H = 24;
  const COC = 0.03;      // acceptable circle of confusion, mm (full frame)
  const SAT = 2.8;       // the raw sensor clips this far above display white
  const SYNC = 1 / 200;  // flash sync speed

  /* ---------- camera scales, in third stops ---------- */
  const F_LABEL = ['1.4', '1.6', '1.8', '2', '2.2', '2.5', '2.8', '3.2', '3.5', '4', '4.5', '5', '5.6', '6.3', '7.1', '8', '9', '10', '11', '13', '14', '16', '18', '20', '22'];
  const T_LABEL = ['30s', '25s', '20s', '15s', '13s', '10s', '8s', '6s', '5s', '4s', '3.2s', '2.5s', '2s', '1.6s', '1.3s', '1s', '0.8s', '0.6s', '1/2', '0.4s', '0.3s', '1/4', '1/5', '1/6', '1/8', '1/10', '1/13', '1/15', '1/20', '1/25', '1/30', '1/40', '1/50', '1/60', '1/80', '1/100', '1/125', '1/160', '1/200', '1/250', '1/320', '1/400', '1/500', '1/640', '1/800', '1/1000', '1/1250', '1/1600', '1/2000', '1/2500', '1/3200', '1/4000', '1/5000', '1/6400', '1/8000'];
  const I_LABEL = ['100', '125', '160', '200', '250', '320', '400', '500', '640', '800', '1000', '1250', '1600', '2000', '2500', '3200', '4000', '5000', '6400', '8000', '10000', '12800', '16000', '20000', '25600'];
  const fVal = i => Math.pow(2, (i + 3) / 6);
  const tVal = i => Math.pow(2, (15 - i) / 3);
  const iVal = i => 100 * Math.pow(2, i / 3);
  const near = (arr, v) => { let i = arr.indexOf(String(v)); return i < 0 ? 0 : i; };
  Lab.scale = {
    F_LABEL, T_LABEL, I_LABEL, fVal, tVal, iVal,
    f: v => near(F_LABEL, v), t: v => near(T_LABEL, v), i: v => near(I_LABEL, v),
    evCam: (N, T, iso) => Math.log2(N * N / T) - Math.log2(iso / 100),
  };

  /* ---------- colour of light: blackbody temperature to linear sRGB ---------- */
  function kelvin(T) {
    T = Math.max(1700, Math.min(20000, T));
    const a = 1e9 / (T ** 3), b = 1e6 / (T * T), c = 1e3 / T;
    const x = T <= 4000 ? -0.2661239 * a - 0.2343589 * b + 0.8776956 * c + 0.17991
      : -3.0258469 * a + 2.1070379 * b + 0.2226347 * c + 0.24039;
    const x2 = x * x, x3 = x2 * x;
    const y = T <= 2222 ? -1.1063814 * x3 - 1.3481102 * x2 + 2.18555832 * x - 0.20219683
      : T <= 4000 ? -0.9549476 * x3 - 1.37418593 * x2 + 2.09137015 * x - 0.16748867
        : 3.081758 * x3 - 5.8733867 * x2 + 3.75112997 * x - 0.37001483;
    const X = x / y, Z = (1 - x - y) / y;
    const rgb = [3.2406 * X - 1.5372 - 0.4986 * Z, -0.9689 * X + 1.8758 + 0.0415 * Z, 0.0557 * X - 0.204 + 1.057 * Z].map(v => Math.max(v, 0.03));
    return rgb.map(v => v / rgb[1]);
  }
  const NEUTRAL = kelvin(6500);
  const lightColour = (T, tint) => kelvin(T).map((v, i) => v / NEUTRAL[i] * (i === 1 ? 1 + (tint || 0) : 1));
  Lab.lightColour = lightColour;

  /* ---------- shaders ---------- */
  const VS = `#version 300 es
  out vec2 vP; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); vP=p*2.-1.; gl_Position=vec4(vP,0.,1.); }`;

  // Painted sRGB canvas -> linear, premultiplied, high dynamic range. Paint at full 255 is a light source.
  const BAKE = `#version 300 es
  precision highp float; uniform sampler2D uTex; uniform vec3 uK; in vec2 vP; out vec4 o;
  void main(){ vec4 c=texture(uTex,vP*.5+.5); vec3 l=mix(c.rgb/12.92,pow((c.rgb+.055)/1.055,vec3(2.4)),step(.04045,c.rgb));
    float e=smoothstep(.97,1.,max(c.r,max(c.g,c.b))); o=vec4(l*mix(vec3(1.),uK,e)*c.a,c.a); }`;

  const LAYER = `#version 300 es
  precision highp float; precision highp int;
  uniform sampler2D uTex; uniform int uKind,uN,uPick;
  uniform vec4 uWin,uView,uFog; uniform vec2 uTexPx,uMove,uXr,uSync; uniform vec3 uCam,uSpin,uJit,uAmb,uFlash;
  uniform float uF,uD,uOpt,uAp,uS,uAiry,uPx,uClamp,uShake,uPan,uBlades,uRound,uMoveMm;
  in vec2 vP; out vec4 o;
  vec2 hash2(float n){ return fract(sin(vec2(n*127.1+3.7,n*311.7+1.3))*43758.5453); }
  float coc(float d){ float s=uS*1000.,D=d*1000.; return uAp*uF/max(s-uF,1.)*abs(D-s)/D; }
  vec2 shake(float t){ return uShake*vec2(t+.16*sin(t*9.),.42*sin(t*6.+1.)-.353+.14*sin(t*17.)); }
  vec2 jit(float t){ if(uJit.z<=0.) return vec2(0.); return (hash2(floor((t+.5)*uJit.z))-.5)*uJit.xy; }
  vec4 board(vec2 q,float t,float foot){
    vec2 w=q*uD/uF+uCam.xy-uMove*t+jit(t);
    if(uSpin.z!=0.){ float a=uSpin.z*t; vec2 e=w-uSpin.xy; w=uSpin.xy+mat2(cos(a),-sin(a),sin(a),cos(a))*e; }
    vec2 uv=(w-uWin.xy)/uWin.zw;
    if(uClamp>.5) uv=clamp(uv,.002,.998); else if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) return vec4(0.);
    return textureLod(uTex,uv,log2(max(foot*uD/uF*uTexPx.x/uWin.z,1.)));
  }
  vec4 ground(vec2 q,float t,float foot){
    if(q.y>-1e-4) return vec4(0.);
    float d=uF*uCam.y/(-q.y),X=q.x*d/uF+uCam.x,Z=d-uCam.z;
    if(Z<uWin.x||Z>uWin.y||X<uXr.x||X>uXr.y) return vec4(0.);
    vec2 uv=(vec2(X,Z-uWin.x)-vec2(uMove.x*t,0.)+jit(t))/uWin.zw;
    vec4 c=textureGrad(uTex,uv,vec2(foot*d/uF/uWin.z,0.),vec2(0.,foot*d*d/(uF*uCam.y)/uWin.w));
    c.rgb=mix(c.rgb,uFog.rgb*c.a,1.-exp(-d*uFog.a)); return c;
  }
  void main(){
    vec2 p=vP*vec2(18.,12.)*uView.z; float cr=cos(uView.w),sr=sin(uView.w); p=mat2(cr,sr,-sr,cr)*p+uView.xy;
    float d=uOpt; if(uKind==1) d=p.y<-1e-4?min(uF*uCam.y/(-p.y),1e5):1e5;
    if(uPick==1){ vec4 c=uKind==0?board(p,0.,uPx):ground(p,0.,uPx); if(c.a<.5) discard;
      float e=clamp((log2(d)+4.)/22.,0.,1.)*255.; o=vec4(floor(e)/255.,fract(e),0.,1.); return; }
    float c=coc(d),R=.5*sqrt(c*c+uAiry*uAiry); vec4 a=vec4(0.);
    if(uN<=1) a=uKind==0?board(p,0.,uPx):ground(p,0.,uPx);
    else {
      float n=float(uN),foot=max(uPx,max(R*2.1/sqrt(n),uMoveMm*1.3/n)),seg=6.2831853/uBlades;
      for(int j=0;j<uN;j++){
        float f=float(j)+.5,th=f*2.39996323,t=fract(f*.7548776662)-.5;
        vec2 k=vec2(cos(th),sin(th))*sqrt(f/n)*mix(cos(seg*.5)/cos(mod(th,seg)-seg*.5),1.,uRound);
        vec2 q=p+k*R+shake(t)+vec2(uPan*t,0.); a+=uKind==0?board(q,t,foot):ground(q,t,foot);
      }
      a/=n;
    }
    float lit=smoothstep(uSync.x-.02,uSync.x+.02,vP.y*.5+.5);
    o=vec4(a.rgb*(uAmb+uFlash*lit/(d*d)),a.a);
  }`;

  const POST = `#version 300 es
  precision highp float; precision highp int;
  uniform sampler2D uAcc; uniform vec3 uWB; uniform float uGain,uIso,uSeed,uCell,uSat,uLod; uniform int uMode,uFrames,uZebra,uEdit,uJpeg;
  uniform float uStep,uLocal; uniform vec4 uE1,uE2; in vec2 vP; out vec4 o;
  uint pcg(uint v){ uint s=v*747796405u+2891336453u; uint w=((s>>((s>>28u)+4u))^s)*277803737u; return (w>>22u)^w; }
  float rnd(inout uint s){ s=pcg(s); return float(s)/4294967295.; }
  vec3 gauss(inout uint s){ vec3 r; for(int i=0;i<3;i++){ float a=max(rnd(s),1e-6),b=rnd(s); r[i]=sqrt(-2.*log(a))*cos(6.2831853*b);} return r; }
  float lum(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
  vec3 tone(vec3 x){ vec3 h=.72+.28*(1.-exp(-(x-.72)/.28)); return mix(x,h,step(.72,x)); }
  vec3 enc(vec3 x){ x=clamp(x,0.,1.); return mix(x*12.92,1.055*pow(x,vec3(1./2.4))-.055,step(.0031308,x)); }
  vec3 dec(vec3 x){ return mix(x/12.92,pow((x+.055)/1.055,vec3(2.4)),step(.04045,x)); }
  // Photons are counted before amplification: raising ISO only divides the count that fills the scale.
  vec3 sensor(vec3 x,float iso,inout uint s){ float full=20000.*100./iso; vec3 e=max(x,0.)*full; return clamp((e+gauss(s)*sqrt(e+5.))/full,0.,uSat); }
  void main(){
    vec2 uv=vP*.5+.5; vec3 h=textureLod(uAcc,uv,uLod).rgb;
    if(uMode==1){ float l=clamp((log2(max(lum(h),1e-6))+14.)/28.,0.,1.)*255.; o=vec4(floor(l)/255.,fract(l),0.,1.); return; }
    uvec2 c=uvec2(gl_FragCoord.xy/uCell); uint s=pcg(c.x+4099u*c.y+uint(uSeed)*7919u); vec3 x;
    if(uFrames>1){
      vec3 sum=vec3(0.); float ws=0.;
      for(int i=0;i<uFrames;i++){ float g=exp2((float(i)-float(uFrames-1)*.5)*uStep); vec3 r=sensor(h*uGain*g,uIso,s); float m=max(r.r,max(r.g,r.b));
        float w=m>=uSat*.96?(i==0?1e-4:0.):g*(1.-smoothstep(uSat*.6,uSat*.96,m))+1e-4; sum+=w*r/g; ws+=w; }
      x=sum/ws; float L=max(lum(x),1e-5),b=0.;
      for(int k=0;k<9;k++){ vec2 q=uv+(vec2(k%3,k/3)-1.)*vec2(.035,.0525); b+=log2(max(lum(textureLod(uAcc,q,uLocal>0.?5.:0.).rgb)*uGain,1e-5)); }
      b=mix(log2(L),b/9.,.75); x*=exp2(-(b-log2(.2))*min(uLocal*1.5,.92)); // compress the broad tones, keep the fine detail
    } else x=sensor(h*uGain,uIso,s);
    x*=uWB;
    if(uEdit==1){
      if(uJpeg==1) x=dec(floor(enc(tone(x))*255.+.5)/255.);
      x*=exp2(uE1.x); x*=vec3(exp2(uE2.z*.5),1.,exp2(-uE2.z*.5)); float g=pow(max(lum(x),1e-6),.4545);
      x*=exp2(uE1.w*3.3*(1.-smoothstep(.0,.62,g))); x*=exp2(uE1.z*1.7*smoothstep(.45,1.15,g));
      vec3 y=enc(tone(x)); float q=lum(y); y=max(y+uE2.x*.12*pow(1.-min(q,1.),3.),0.);
      vec3 S=y*y*(3.-2.*y); y=mix(y,uE1.y>0.?S:mix(vec3(.45),y,.35),abs(uE1.y)); y=mix(vec3(lum(y)),y,1.+uE2.y); o=vec4(clamp(y,0.,1.),1.);
    } else o=vec4(enc(tone(x)),1.);
    if(uZebra==1){ float m=max(o.r,max(o.g,o.b)),st=step(.5,fract((gl_FragCoord.x+gl_FragCoord.y)/14.)); if(m>.992) o.rgb=mix(vec3(.05),vec3(1.,.25,.2),st); else if(m<.035) o.rgb=mix(vec3(.1,.25,.9),o.rgb,st); }
  }`;

  /* ---------- the simulator ---------- */
  class Sim {
    constructor() {
      const cv = (this.canvas = document.createElement('canvas'));
      cv.className = 'photo'; cv.width = 960; cv.height = 640;
      const gl = (this.gl = cv.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true }));
      if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) { this.failed = true; return; }
      gl.getExtension('OES_texture_float_linear');
      this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      this.pBake = this.program(BAKE); this.pLayer = this.program(LAYER); this.pPost = this.program(POST);
      gl.bindVertexArray(gl.createVertexArray());
      this.fbBake = gl.createFramebuffer(); this.fbAcc = gl.createFramebuffer(); this.fbSmall = gl.createFramebuffer();
      this.small = this.texture(192, 128, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbSmall);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.small, 0);
      this.paper = document.createElement('canvas');
      this.pen = this.paper.getContext('2d', { willReadFrequently: false });
      this.buf = new Uint8Array(192 * 128 * 4);
      this.layers = []; this.seed = 1;
      this.resize(960);
    }
    program(fs) {
      const gl = this.gl, p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = { loc: gl.getUniformLocation(p, a.name), type: a.type }; }
      return { p, u };
    }
    use(prog, vals) {
      const gl = this.gl; gl.useProgram(prog.p);
      for (const k in vals) {
        const u = prog.u[k], v = vals[k]; if (!u) continue;
        if (u.type === gl.INT || u.type === gl.SAMPLER_2D) gl.uniform1i(u.loc, v);
        else if (u.type === gl.FLOAT) gl.uniform1f(u.loc, v);
        else if (u.type === gl.FLOAT_VEC2) gl.uniform2fv(u.loc, v);
        else if (u.type === gl.FLOAT_VEC3) gl.uniform3fv(u.loc, v);
        else gl.uniform4fv(u.loc, v);
      }
    }
    texture(w, h, ifmt, fmt, type) {
      const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    resize(w) {
      w = Math.round(Math.max(360, Math.min(1320, w)) / 6) * 6; const h = w * 2 / 3;
      if (this.W === w) return false;
      const gl = this.gl; this.W = w; this.H = h; this.canvas.width = w; this.canvas.height = h;
      if (this.acc) gl.deleteTexture(this.acc);
      this.acc = this.texture(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbAcc);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.acc, 0);
      this.layers.forEach(l => { l.win = null; });
      return true;
    }
    setScene(scene, envName) {
      const env = scene.envs[envName] || Object.values(scene.envs)[0];
      if (this.scene === scene && this.env === env) return;
      const gl = this.gl;
      this.layers.forEach(l => l.tex && gl.deleteTexture(l.tex));
      this.scene = scene; this.env = env;
      this.layers = scene.layers.map(d => ({ d, tex: null, win: null }));
    }
    paint(L, win, pw, ph) {
      const gl = this.gl, c = this.pen, d = L.d;
      pw = Math.max(8, Math.min(2048, Math.round(pw))); ph = Math.max(8, Math.min(2048, Math.round(ph)));
      this.paper.width = pw; this.paper.height = ph;
      const sx = pw / win[2], sy = ph / win[3];
      c.setTransform(sx, 0, 0, -sy, -win[0] * sx, (win[1] + win[3]) * sy);
      c.lineCap = c.lineJoin = 'round';
      d.paint(c, this.env, Lab.rng(d.seed || 7), win);
      const raw = this.texture(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, this.paper);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      if (L.tex) gl.deleteTexture(L.tex);
      L.tex = this.texture(pw, ph, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (d.kind === 'ground') {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbBake);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, L.tex, 0);
      gl.viewport(0, 0, pw, ph); gl.disable(gl.BLEND);
      gl.bindTexture(gl.TEXTURE_2D, raw);
      const k = Math.max(0.9, Math.pow(2, (d.lampEv || 8.6) - this.env.ev)), amb = lightColour(this.env.T || 5500);
      this.use(this.pBake, { uTex: 0, uK: amb.map(v => k / v) });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindTexture(gl.TEXTURE_2D, L.tex); gl.generateMipmap(gl.TEXTURE_2D);
      gl.deleteTexture(raw);
      L.win = win; L.px = [pw, ph];
    }
    /* s: {N,T,iso,f,D,S,support,pan,view:{ax,ay,roll,zoom},camY,flash,illum,...} */
    geometry(s) {
      const sc = this.scene, zoom = s.zoom || 1;
      return { sc, zoom, camX: sc.cam.x, camY: s.camY || sc.cam.y, D: s.D || sc.cam.D, shift: [((s.ax || 0) + (s.zx || 0)) * s.f, ((s.ay || 0) + (s.zy || 0)) * s.f] };
    }
    drawLayers(s, pick) {
      const gl = this.gl, g = this.geometry(s), px = SENSOR_W / this.W * g.zoom;
      const A = s.N ? s.f / s.N : 0, airy = 2.44 * 0.00055 * s.N;
      const shake = this.shakeMm(s);
      const amb = lightColour(s.illumT || this.env.T || 5500, s.illumTint);
      // Panning turns the camera, so every distance slides by the same amount on the sensor.
      const panMm = s.pan ? (g.sc.pan || 0) * s.T * s.f / g.D : 0;
      const flashK = s.flash ? (36 * 36 * s.flash) / (s.N * s.N) * (s.iso / 100) / s.gainAmb : 0;
      const sync = s.T < SYNC * 0.99 ? 1 - s.T / SYNC : -1;
      for (const L of this.layers) {
        const d = L.d, ground = d.kind === 'ground';
        let dist = d.abs || g.D + (d.z || 0); if (!ground && dist < 0.25) continue;
        const opt = d.opt || dist;
        const v = d.v || [0, 0], move = [v[0] * s.T, v[1] * s.T], toMm = s.f / (ground ? g.D : dist);
        const moveMm = Math.hypot(move[0] * toMm - panMm, move[1] * toMm);
        const cMax = ground ? Math.max(this.coc(s, 1e5), this.coc(s, Math.max(0.4, s.f * g.camY / 12))) : this.coc(s, opt);
        const R = Math.sqrt(cMax * cMax + airy * airy) / 2 / px, M = Math.max(moveMm, shake) / px;
        const spinA = d.spin ? d.spin[2] * s.T : 0;
        const jit = d.jit ? [d.jit[0], d.jit[1], 1 + s.T / (d.jit[2] || 0.4)] : [0, 0, 0];
        let n = 1;
        if (!pick && (R > 0.55 || M > 0.55 || Math.abs(spinA) > 0.02 || jit[2] > 1.2)) n = Math.round(Math.min(170, Math.max(14, R * R * 1.3 + 10, M * 1.1, Math.abs(spinA) * 40, jit[2] * 8)));
        if (ground) {
          if (!L.tex) this.paint(L, [0, 0, d.tile[0], d.tile[1]], d.res[0], d.res[1]);
        } else {
          const k = dist / s.f, hw = 18 * g.zoom, hh = 12 * g.zoom, roll = s.roll ? 1.25 : 1;
          const cx = g.shift[0] * k + g.camX, cy = g.shift[1] * k + g.camY;
          const mx = Math.min(hw * 1.5, cMax / 2 + shake + moveMm / 2), my = cMax / 2 + shake;
          const need = [cx - (hw * roll + mx) * k, cy - (hh * roll + my) * k, cx + (hw * roll + mx) * k, cy + (hh * roll + my) * k];
          const b = d.b, cut = r => [Math.max(b[0], r[0]), Math.max(b[1], r[1]), Math.min(b[2], r[2]), Math.min(b[3], r[3])];
          const n0 = cut(need); if (n0[0] >= n0[2] || n0[1] >= n0[3]) { if (!d.clamp) continue; }
          const w = L.win, vis = 2 * hw * k, dens = this.W / vis;
          const ok = w && w[0] <= n0[0] + 1e-6 && w[1] <= n0[1] + 1e-6 && w[0] + w[2] >= n0[2] - 1e-6 && w[1] + w[3] >= n0[3] - 1e-6 && L.px[0] / w[2] > Math.min(dens, 2048 / (n0[2] - n0[0])) * 0.62;
          if (!ok) {
            const ex = (need[2] - need[0]) * 0.16, ey = (need[3] - need[1]) * 0.16;
            let r = cut([need[0] - ex, need[1] - ey, need[2] + ex, need[3] + ey]); if (r[0] >= r[2] || r[1] >= r[3]) r = b.slice();
            const ww = r[2] - r[0], wh = r[3] - r[1], q = Math.min(dens, 2048 / ww, 2048 / wh);
            this.paint(L, [r[0], r[1], ww, wh], ww * q, wh * q);
          }
        }
        if (pick) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbSmall); gl.viewport(0, 0, 192, 128); gl.disable(gl.BLEND); }
        else { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbAcc); gl.viewport(0, 0, this.W, this.H); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
        gl.bindTexture(gl.TEXTURE_2D, L.tex);
        const gain = typeof d.gain === 'function' ? d.gain(this.env) : d.gain || 1, fog = d.fog || [0, 0, 0, 0];
        this.use(this.pLayer, {
          uTex: 0, uKind: ground ? 1 : 0, uN: n, uPick: pick ? 1 : 0,
          uWin: ground ? [d.range[0], d.range[1], d.tile[0], d.tile[1]] : L.win, uTexPx: L.px,
          uXr: d.xr || [-1e6, 1e6], uF: s.f, uD: dist, uOpt: opt, uAp: A, uS: s.S, uAiry: airy, uPx: px,
          uCam: ground ? [g.camX, g.camY - (d.y || 0), g.D] : [g.camX, g.camY, 0],
          uView: [g.shift[0], g.shift[1], g.zoom, s.roll || 0], uMove: move, uMoveMm: Math.max(moveMm, shake),
          uSpin: d.spin ? [d.spin[0], d.spin[1], spinA] : [0, 0, 0], uJit: jit, uShake: shake, uPan: panMm, uClamp: d.clamp ? 1 : 0,
          uBlades: 7, uRound: s.N < 2 ? 1 : s.N < 4 ? 0.6 : 0.15, uFog: fog,
          uAmb: amb.map(v => v * gain), uFlash: d.lamp ? [0, 0, 0] : [flashK, flashK, flashK * 0.97], uSync: [sync, 0],
        });
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    }
    coc(s, d) { const S = s.S * 1000, D = d * 1000; return (s.f / s.N) * s.f / Math.max(S - s.f, 1) * Math.abs(D - S) / D; }
    shakeMm(s) {
      if (s.support === 'tripod') return 0;
      // Calibrated to the 1/focal-length rule: about 0.03 mm of blur for 50 mm at 1/50 s.
      return s.f * 0.022 * Math.pow(s.T, 0.92) * (s.support === 'stab' ? 1 / 16 : 1);
    }
    render(s) {
      const gl = this.gl, g = this.geometry(s);
      s.evCam = Lab.scale.evCam(s.N, s.T, s.iso) + (s.nd || 0);
      const evScene = this.env.ev + (s.light || 0);
      s.gainAmb = Math.pow(2, evScene - s.evCam);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbAcc);
      gl.viewport(0, 0, this.W, this.H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      if (s.studio) Lab.drawStudio(this, s); else this.drawLayers(s, false);
      gl.disable(gl.BLEND);
      gl.bindTexture(gl.TEXTURE_2D, this.acc); gl.generateMipmap(gl.TEXTURE_2D);
      let gain = s.hold ? (s.holdGain || 1) : s.gainAmb, metered = null;
      if (s.meter) {
        metered = this.meter(s.meter, s.mx, s.my);
        gain = 0.18 / metered * Math.pow(2, s.ec || 0);
      }
      s.gain = gain; s.metered = metered;
      this.post(s, false);
      return this.metrics(s, g);
    }
    post(s, small, mode) {
      const gl = this.gl, wb = lightColour(s.wb || 5500, s.wbTint), e = s.edit || {};
      gl.bindFramebuffer(gl.FRAMEBUFFER, small ? this.fbSmall : null);
      gl.viewport(0, 0, small ? 192 : this.W, small ? 128 : this.H); gl.disable(gl.BLEND);
      gl.bindTexture(gl.TEXTURE_2D, this.acc);
      this.use(this.pPost, {
        uAcc: 0, uMode: mode || 0, uGain: s.gain, uIso: s.hold ? (s.holdIso || 100) : s.iso, uSeed: this.seed, uSat: SAT, uLod: small ? Math.log2(this.W / 192) : 0,
        uCell: small ? 1 : Math.max(1, Math.round(this.W / 900)) * (s.zoom && s.zoom < 1 ? 2 : 1),
        uWB: wb.map(v => 1 / v), uFrames: s.frames || 1, uStep: s.spacing || 2, uLocal: s.local || 0, uZebra: s.zebra && !small ? 1 : 0,
        uEdit: s.edit ? 1 : 0, uJpeg: s.jpeg ? 1 : 0,
        uE1: [e.exposure || 0, e.contrast || 0, e.highlights || 0, e.shadows || 0], uE2: [e.blacks || 0, e.sat || 0, e.temp || 0, 0],
      });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    readSmall() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbSmall); gl.readPixels(0, 0, 192, 128, gl.RGBA, gl.UNSIGNED_BYTE, this.buf); return this.buf; }
    histogram(s) {
      this.post(s, true); const b = this.readSmall(), h = [new Float32Array(64), new Float32Array(64), new Float32Array(64)];
      let hi = 0, lo = 0;
      for (let i = 0; i < b.length; i += 4) {
        for (let c = 0; c < 3; c++) h[c][b[i + c] >> 2]++;
        const m = Math.max(b[i], b[i + 1], b[i + 2]); if (m > 252) hi++; if (m < 9) lo++;
      }
      const n = b.length / 4; return { h, n, hi: hi / n, lo: lo / n };
    }
    /* Reflective meter: average scene luminance over the chosen pattern. */
    meter(pattern, mx, my) {
      this.post({ gain: 1, iso: 100, N: 8, T: 1 }, true, 1); const b = this.readSmall();
      let sum = 0, ws = 0; const X = (mx == null ? 0.5 : mx) * 192, Y = (1 - (my == null ? 0.5 : my)) * 128;
      for (let y = 0; y < 128; y++) for (let x = 0; x < 192; x++) {
        const i = (y * 192 + x) * 4, l = Math.pow(2, (b[i] + b[i + 1] / 255) / 255 * 28 - 14);
        let w = 1;
        if (pattern === 'spot') w = Math.hypot(x - X, y - Y) < 4.5 ? 1 : 0;
        else if (pattern === 'centre') { const r = Math.hypot((x - 96) / 1.2, y - 64); w = r < 38 ? 1 : 0.18; }
        sum += w * Math.min(l, 8); ws += w;
      }
      return Math.max(sum / ws, 1e-4);
    }
    pick(s, nx, ny) {
      if (s.studio) return null;
      const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbSmall); gl.viewport(0, 0, 192, 128); gl.clearColor(1, 1, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      this.drawLayers(s, true); const p = new Uint8Array(4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbSmall);
      gl.readPixels(Math.min(191, Math.floor(nx * 192)), Math.min(127, Math.floor((1 - ny) * 128)), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
      return Math.pow(2, (p[0] + p[1] / 255) / 255 * 22 - 4);
    }
    /* Everything the lessons and missions judge, in physical units. */
    metrics(s, g) {
      const sc = this.scene, m = {}, H = (s.f * s.f / (s.N * COC) + s.f) / 1000, S = s.S;
      m.hyper = H; m.near = S * (H - s.f / 1000) / (H + S - 2 * s.f / 1000); m.far = S >= H ? Infinity : S * (H - s.f / 1000) / (H - S);
      m.ev = s.gain ? Math.log2(s.gain) : 0; m.shake = this.shakeMm(s); m.D = g.D;
      m.subjectCoc = this.coc(s, g.D + (sc.subjectZ || 0));
      m.bgCoc = this.coc(s, sc.bgD || g.D + (sc.bgZ || 10)); m.bgBlur = m.bgCoc / SENSOR_W * 100;
      const pan = s.pan && sc.pan ? sc.pan : 0;
      m.motion = sc.moving ? Math.abs(sc.moving.v - pan) * s.T * s.f / (g.D + (sc.moving.z || 0)) : 0;
      m.bgMotion = pan * s.T * s.f / g.D;
      m.airy = 2.44 * 0.00055 * s.N;
      m.flashEv = s.flash ? Math.log2(36 * 36 * s.flash / (s.N * s.N * g.D * g.D) * s.iso / 100) : -Infinity;
      m.synced = s.T >= SYNC * 0.99;
      return m;
    }
    thumb(w) { const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * 2 / 3); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(this.canvas, 0, 0, c.width, c.height); return c; }
  }
  Lab.Sim = Sim; Lab.COC = COC; Lab.SYNC = SYNC;
  Lab.rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
})();
