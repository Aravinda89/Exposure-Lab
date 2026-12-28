/* Exposure Lab: the lighting studio. A plaster head is ray-marched in 3D so that every
 * shadow on it (Rembrandt, loop, butterfly, split) comes from where the lamp really is. */
(function () {
  'use strict';
  const Lab = (window.Lab = window.Lab || {});

  const FS = `#version 300 es
  precision highp float;
  uniform vec3 uKey; uniform float uAng,uFill,uRim,uCam,uBack,uSide; in vec2 vP; out vec4 o;
  float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
  float smax(float a,float b,float k){ return -smin(-a,-b,k); }
  float ell(vec3 p,vec3 r){ float a=length(p/r),b=length(p/(r*r)); return a*(a-1.)/b; }
  float cap(vec3 p,vec3 a,vec3 b,float r1,float r2){ vec3 q=b-a; float h=clamp(dot(p-a,q)/dot(q,q),0.,1.); return length(p-a-q*h)-mix(r1,r2,h); }
  float map(vec3 p){
    vec3 q=vec3(sqrt(p.x*p.x+.0016),p.yz); // rounded mirror, so there is no crease down the middle
    float d=ell(p-vec3(0.,.32,-.12),vec3(.76,.8,.92));                                  // skull
    d=smin(d,ell(p-vec3(0.,-.3,.2),vec3(.6,.78,.62)),.28);                              // face
    d=smin(d,ell(p-vec3(0.,-.88,.52),vec3(.25,.16,.2)),.2);                             // chin
    d=smin(d,cap(q,vec3(.4,-.46,.0),vec3(.17,-.85,.4),.12,.1),.26);                    // jaw
    d=smin(d,length(q-vec3(.4,-.14,.52))-.19,.36);                                      // cheekbones
    d=smin(d,cap(q,vec3(.09,.26,.8),vec3(.42,.27,.6),.085,.07),.14);                    // brow
    d=smax(d,-(length((q-vec3(.29,.09,.98))/vec3(1.15,.8,1.))-.2),.16);                 // eye sockets
    float eye=length(q-vec3(.27,.075,.63))-.145;
    float lid=max(length(q-vec3(.27,.08,.63))-.163,-(q.y-.105+.35*abs(q.x-.27)*abs(q.x-.27)*4.)); lid=min(lid,max(length(q-vec3(.27,.07,.63))-.158,q.y-.02));
    d=smin(d,min(eye,lid),.035);
    d=smin(d,cap(p,vec3(0.,.2,.82),vec3(0.,-.2,1.04),.062,.092),.11);                   // nose
    d=smin(d,length((q-vec3(.085,-.235,.94))/vec3(1.,.85,1.1))-.068,.07);
    d=smax(d,-(length(q-vec3(.052,-.31,.985))-.026),.03);
    d=smin(d,ell(p-vec3(0.,-.5,.68),vec3(.25,.18,.14)),.16);                            // muzzle
    d=smin(d,ell(q-vec3(.05,-.474,.838),vec3(.145,.04,.066)),.045);                     // lips
    d=smin(d,ell(p-vec3(0.,-.572,.83),vec3(.135,.052,.074)),.045);
    d=smax(d,-cap(q,vec3(0.,-.522,.925),vec3(.18,-.514,.81),.012,.007),.03);
    float ear=ell(q-vec3(.76,.0,-.08),vec3(.075,.21,.14)); ear=smax(ear,-(length(q-vec3(.83,.02,-.04))-.08),.05); d=smin(d,ear,.05);
    d=smin(d,cap(p,vec3(0.,-.7,-.12),vec3(0.,-1.6,-.24),.4,.42),.16);                   // neck
    d=smin(d,ell(p-vec3(0.,-2.2,-.28),vec3(1.5,.52,.5)),.42);                           // shoulders
    return d*.86;
  }
  vec3 nrm(vec3 p){ vec2 e=vec2(.0012,-.0012); return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx)); }
  float shadow(vec3 p,vec3 l,float dist,float ang){ float r=1.,t=.03; for(int i=0;i<44;i++){ float h=map(p+l*t); r=min(r,.5+.5*h/(ang*t)); if(r<0.) break; t+=clamp(h,.018,.2); if(t>min(dist,3.6)) break; } r=clamp(r,0.,1.); return r*r*(3.-2.*r); }
  float ao(vec3 p,vec3 n){ float a=0.,w=1.; for(int i=1;i<5;i++){ float d=.07*float(i); a+=(d-map(p+n*d))*w; w*=.6; } return clamp(1.-1.5*a,0.,1.); }
  void main(){
    vec3 ro=vec3(0.,-.2,.4+uCam),rd=normalize(vec3(vP*vec2(2.7,1.8)/uCam,-1.)); vec3 foc=vec3(0.,-.1,.5); vec3 col;
    float t=max(uCam-1.7,.02); bool hit=false; float edge=1.;
    for(int i=0;i<90;i++){ float h=map(ro+rd*t); edge=min(edge,h/(.0022*uCam)); if(h<.0007*t+.0004){ hit=true; break; } t+=h; if(t>uCam+2.8) break; }
    float kd=length(uKey-foc);
    // backdrop: the same lamp, further away, so it falls off with the square of the distance
    float tb=(ro.z+uBack)/-rd.z; vec3 b=ro+rd*tb; vec3 lb=uKey-b; float fb=kd*kd/dot(lb,lb);
    col=vec3(.40,.43,.47)*(fb*max(normalize(lb).z,0.)+uFill*.35)*(1.-.1*dot(vP,vP));
    if(hit){
      vec3 p=ro+rd*t,n=nrm(p),v=-rd; float a=ao(p,n);
      vec3 lk=uKey-p; float d2=dot(lk,lk); vec3 l=lk/sqrt(d2); float wrap=min(uAng*.42,.4);
      float nd=max((dot(n,l)+wrap)/(1.+wrap),0.); float s=shadow(p+n*.012,l,sqrt(d2),max(uAng*.6,.02));
      vec3 h=normalize(l+v); float sp=pow(max(dot(n,h),0.),mix(70.,14.,min(uAng*1.4,1.)))*mix(.34,.1,min(uAng*1.4,1.));
      vec3 alb=vec3(.80,.77,.73); vec3 c=(alb*nd+sp)*1.25*s*kd*kd/d2;
      vec3 lf=normalize(vec3(-uSide*2.2,.4,3.)); c+=alb*uFill*(.35+.65*max(dot(n,lf)*.6+.4,0.))*a;
      vec3 lr=normalize(vec3(-uSide*1.7,1.0,-1.9)); float r=max(dot(n,lr),0.)*shadow(p+n*.02,lr,4.,.2); c+=vec3(1.,.96,.9)*uRim*r*(.6+1.6*pow(1.-max(dot(n,v),0.),2.));
      c+=alb*.02*a; col=c*mix(.75,1.,a);
    }
    o=vec4(max(col,0.),1.);
  }`;

  let prog = null;
  Lab.drawStudio = (sim, s) => {
    const gl = sim.gl; if (!prog) prog = sim.program(FS);
    const L = s.lamp, az = L.az * Math.PI / 180, el = L.el * Math.PI / 180, k = L.dist * 4; // one head is 0.25 m, drawn 1 unit = 0.25 m
    gl.disable(gl.BLEND);
    sim.use(prog, {
      uKey: [Math.sin(az) * Math.cos(el) * k, Math.sin(el) * k - 0.1, Math.cos(az) * Math.cos(el) * k + 0.5],
      uAng: Math.min(L.size / 2 / L.dist, 1.4), uFill: L.fill, uRim: L.rim ? 1.5 : 0, uCam: L.cam * 4, uBack: L.back * 4, uSide: L.az < 0 ? -1 : 1,
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  /* Names a portrait photographer would give the lamp's position. */
  Lab.lightPattern = L => {
    const a = Math.abs(L.az), e = L.el;
    if (e < -5) return ['Underlight', 'Light from below reverses every familiar shadow. It is the campfire ghost-story look.'];
    if (a > 115) return ['Rim or back light', 'The lamp is behind the head, so only the edge is lit. Add fill to see the face.'];
    if (a >= 72) return ['Split', 'Half the face is lit, half is dark. Dramatic and hard to flatter with.'];
    if (a >= 38 && e >= 22 && e <= 62) return ['Rembrandt', 'The nose shadow joins the cheek shadow and leaves a small triangle of light under the far eye.'];
    if (a >= 18 && e >= 15 && e <= 62) return ['Loop', 'A short nose shadow points down towards the corner of the mouth. It suits almost everyone.'];
    if (a < 18 && e >= 25) return ['Butterfly', 'A symmetrical shadow sits right under the nose. The classic beauty and glamour light.'];
    if (a < 18) return ['Flat front light', 'The lamp is next to the lens, so shadows hide behind the face. Even, but shapeless.'];
    return ['Between patterns', 'Raise or turn the lamp and watch the nose shadow change.'];
  };
})();
