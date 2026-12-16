// WebGL2 bez knihoven: jedna síť, stav každého prvku v textuře, stíny od slunce, rentgen, řez.
(function () {
'use strict';
const S = window.S3, { sin, cos, tan, hypot, max, min } = Math;
// materiál: [barva, vzor, měřítko vzoru, průhlednost]
const V = { hladky: 0, beton: 1, cihla: 2, vata: 3, pena: 4, rada: 5, kamen: 6, prkna: 7, dlazba: 8, zamkova: 9, trava: 10, zemina: 11, kov: 12, pruhy: 13, latka: 14 };
const MAT = { beton: ['#b9b8b2', V.beton, 1], betonProsty: ['#9c9a92', V.beton, 1], sterk: ['#a39a8a', V.kamen, 14], cihla: ['#c4714b', V.cihla, 1], sdk: ['#e9e7df', V.hladky, 1], vata: ['#e6c84f', V.vata, 1], xps: ['#e79ab0', V.rada, 12], eps: ['#f2f2ee', V.pena, 45], nop: ['#2d2f33', V.pena, 25], omitka: ['#d4d6d6', V.beton, 2], mozaika: ['#4c5055', V.pena, 120], potěr: ['#a8a49a', V.beton, 1], korek: ['#b98a55', V.prkna, 1], dlazba: ['#cfd3d4', V.dlazba, 3.333], dlazbaVen: ['#bcb9b1', V.dlazba, 2], zamkova: ['#a9a49b', V.zamkova, 1], drevo: ['#c39a62', V.prkna, 1.4], ram: ['#3a3e43', V.hladky, 1], sklo: ['#7fa9bd', V.hladky, 1, .1], bila: ['#f4f4f1', V.hladky, 1], plech: ['#4a4f55', V.kov, 1], hlinik: ['#aab0b5', V.kov, 1], ocel: ['#8e959b', V.kov, 1], med: ['#c8743c', V.kov, 1], asfalt: ['#26282b', V.pruhy, 1], parozabrana: ['#c9ccd1', V.pruhy, 1], kacirek: ['#b8b1a4', V.kamen, 24], guma: ['#2b2b2b', V.hladky, 1], trava: ['#56733a', V.trava, 1], zemina: ['#8a6844', V.zemina, 1], kanal: ['#9a5a25', V.hladky, 1], dest: ['#7a3fc0', V.hladky, 1], plast: ['#5a4b8c', V.hladky, 1], studena: ['#2f7de0', V.hladky, 1], tepla: ['#e2463f', V.hladky, 1], topeni: ['#f0702a', V.hladky, 1], zpatecka: ['#f2b03a', V.hladky, 1], chlad: ['#35c4d7', V.hladky, 1], vzt: ['#9fb6c4', V.kov, 1], kabel: ['#e8d02e', V.hladky, 1], drenaz: ['#d8b13c', V.hladky, 1], zdroj: ['#dfe4e8', V.hladky, 1], prostup: ['#ff8a1e', V.hladky, 1, .35], svetlo: ['#fff6d8', V.hladky, 1], nabytek: ['#e6e1d6', V.hladky, 1], latka: ['#6d7f8d', V.latka, 1], keramika: ['#fbfbfa', V.hladky, 1] };
const JM = Object.keys(MAT), hex = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const VS = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;in vec3 p;in vec3 n;in vec2 mi;uniform mat4 VP;uniform sampler2D stav;uniform int pruchod;uniform float alfa[${JM.length}];out vec3 P;flat out vec3 N;out vec3 Ns;flat out int m;flat out vec4 st;
void main(){int id=int(mi.y);st=texelFetch(stav,ivec2(id%256,id/256),0);m=int(mi.x);int s=int(st.r*255.+.5);bool pr=s==2||alfa[m]<1.;P=p;N=n;Ns=n;gl_Position=VP*vec4(p,1.);if(s==0||(pruchod==0&&pr)||(pruchod==1&&!pr)||(pruchod==2&&pr))gl_Position=vec4(2.,2.,2.,1.);}`;
const FS = `#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;in vec3 P;flat in vec3 N;in vec3 Ns;flat in int m;flat in vec4 st;uniform vec3 barva[${JM.length}];uniform vec2 vzor[${JM.length}];uniform float alfa[${JM.length}];uniform vec3 oko,slunce;uniform mat4 SVP;uniform sampler2DShadow stin;uniform vec4 rez;uniform int pruchod,duch;uniform float svit,rentgen,strop;out vec4 o;
float h(vec2 v){v=fract(v*vec2(.1031,.1030));v+=dot(v,v.yx+33.33);return fract((v.x+v.y)*v.x);}
float sum(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
vec2 bunky(vec2 v){vec2 i=floor(v),f=fract(v);float a=9.,c=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),q=i+g;vec2 d=g+vec2(h(q),h(q+17.3))*.8+.1-f;float l=dot(d,d);if(l<a){a=l;c=h(q+5.1);}}return vec2(sqrt(a),c);}
void main(){if(rez.w<1e8&&dot(P,rez.xyz)>rez.w)discard;vec3 V=normalize(oko-P),n=normalize(Ns);bool zada=dot(N,V)<0.;
 vec3 b=barva[m];vec3 a=abs(N);vec2 u=a.z>.6?P.xy:a.x>a.y?P.yz:P.xz;float d=distance(oko,P),j=clamp(1.6-d/14.,0.,1.),t=1.;int k=int(vzor[m].x);float s=vzor[m].y;vec2 q=floor(u*32.)/32.;
 if(k==1)t=.94+.1*sum(q*7.*s)+.05*h(q*97.)*j;
 else if(k==2){vec2 c=vec2(u.x/.375,P.z/.25);if(a.z>.6)c=u/vec2(.375,.25);c.x+=.5*mod(floor(c.y),2.);vec2 f=fract(c);float g=step(f.x,.03)+step(f.y,.05);t=mix(.9+.2*h(floor(c)),1.35,min(g,1.));}
 else if(k==3)t=.88+.2*sum(vec2(u.x*6.+sin(u.y*22.)*.5,u.y*40.))+.08*h(q*90.)*j;
 else if(k==4){vec2 c=bunky(u*s);t=.93+.12*c.y-.25*smoothstep(.45,.75,c.x)*j;}
 else if(k==5)t=.92+.1*step(.5,fract(u.y*s));
 else if(k==6){vec2 c=bunky(u*s);t=(.72+.5*c.y)*(1.-.55*smoothstep(.42,.72,c.x));}
 else if(k==7){float r=floor(u.y*7.*s);float f=fract(u.y*7.*s);t=(.86+.22*h(vec2(r,floor(u.x*.8+h(vec2(r,3.))*5.))))*(1.-.35*step(f,.04)*j)+.06*sum(vec2(q.x*3.,q.y*60.));}
 else if(k==8){vec2 f=fract(u*s),c=floor(u*s);t=(.95+.08*h(c))*(1.-.35*step(min(min(f.x,1.-f.x),min(f.y,1.-f.y)),.02));}
 else if(k==9){vec2 c=u*vec2(5.,10.);c.x+=.5*mod(floor(c.y),2.);vec2 f=fract(c);t=(.88+.2*h(floor(c)))*(1.-.4*step(min(f.x,f.y),.06));}
 else if(k==10){t=.78+.28*h(floor(u*8.))+.18*sum(u*.6);if(zada||a.z<.35){b=vec3(.25,.145,.065);t=.8+.35*h(floor(u*8.));}}
 else if(k==11)t=.8+.35*h(floor(u*10.));
 else if(k==12)t=.97+.04*step(.5,fract(u.x*1.66));
 else if(k==13)t=.9+.25*step(.93,fract((u.x+u.y)*4.));
 else if(k==14)t=.9+.15*h(floor(u*160.))*j+.05;
 b*=t;if(zada)n=-n;float f=max(dot(n,slunce),0.),st2=0.;vec4 w=SVP*vec4(P+n*.03,1.);vec3 c=w.xyz*.5+.5;if(f>0.&&all(greaterThan(c,vec3(0.)))&&all(lessThan(c,vec3(1.)))){for(int y=0;y<2;y++)for(int x=0;x<2;x++)st2+=texture(stin,vec3(c.xy+(vec2(x,y)-.5)/2600.,c.z-.0006))*.25;}else st2=1.;
 vec3 sv=vec3(1.,.93,.80)*f*st2*1.55+mix(vec3(.20,.19,.175),vec3(.36,.42,.52),n.z*.5+.5);float lam=svit*max(dot(n,V),0.)/(1.+d*d*.12);sv+=vec3(1.,.93,.8)*lam;vec3 x=b*sv;if(rentgen>.5&&pruchod==0&&st.b>.5)x=b*(.85+.5*max(dot(n,V),0.));if(m==${JM.indexOf('svetlo')})x=vec3(1.,.95,.82)*1.3;if(m==${JM.indexOf('sklo')})x+=vec3(.25)*pow(1.-abs(dot(n,V)),3.);
 x=mix(x,vec3(1.,.72,.2),st.g*.14);float al=1.;if(pruchod==1){al=alfa[m];if(int(st.r*255.+.5)==2){float okraj=pow(1.-abs(dot(n,V)),2.);al=rentgen>.5?mix(.010,.035,okraj):mix(.05,.16,okraj);x=mix(x,vec3(.35,.55,.75),rentgen*.6);}if(st.g>.5)al=max(al,.16);}
 x=mix(x,rentgen>.5?vec3(.02,.04,.07):vec3(.42,.56,.74),pruchod==1?0.:smoothstep(60.,150.,d));x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);o=vec4(pow(max(x,0.),vec3(1./2.2)),al);if(duch>0){bool d2=int(st.r*255.+.5)==2;if(d2!=(duch==2))discard;if(duch==2)o=vec4(o.rgb*al,min(1.,al/strop));}}`;
const VSh = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;in vec3 p;in float id;uniform mat4 VP;uniform sampler2D stav;uniform vec3 oko;out vec3 P;flat out float rent;void main(){int i=int(id);float s=texelFetch(stav,ivec2(i%256,i/256),0).r*255.;P=p;rent=s>1.5?1.:0.;vec3 q=mix(p,oko,.0012);gl_Position=VP*vec4(q,1.);if(s<.5)gl_Position=vec4(2.,2.,2.,1.);}`;
const FSh = `#version 300 es
precision highp float;precision highp int;in vec3 P;flat in float rent;uniform vec3 oko;uniform vec4 rez;uniform float rentgen,strop;uniform int duch;out vec4 o;void main(){if(rez.w<1e8&&dot(P,rez.xyz)>rez.w)discard;if(duch>0&&(rent>.5)!=(duch==2))discard;float d=distance(P,oko);o=rent>.5?vec4(.55,.78,1.,(rentgen>.5?.10:.3)*clamp(1.4-d/40.,.15,1.)):vec4(.05,.06,.08,.5*clamp(1.3-d/22.,0.,1.));if(duch==2)o=vec4(o.rgb*o.a,min(1.,o.a/strop));}`;
// plochy řezu: plná barva materiálu, nebo bílý papír se šrafou
const SRAFA = { beton: 1, betonProsty: 2, cihla: 3, vata: 4, eps: 4, xps: 4, sterk: 5, kacirek: 5, zemina: 6, trava: 6, drevo: 7, korek: 7, sdk: 8, potěr: 9, zamkova: 3, dlazbaVen: 3 };
const VR = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;in vec3 p;in vec4 q;uniform mat4 VP;uniform sampler2D stav;out vec2 uv;flat out int m;flat out float zv;void main(){uv=q.xy;m=int(q.z);int i=int(q.w);zv=texelFetch(stav,ivec2(i%256,i/256),0).g;gl_Position=VP*vec4(p,1.);}`;
const FR = `#version 300 es
precision highp float;precision highp int;in vec2 uv;flat in int m;flat in float zv;uniform vec3 barva[${JM.length}];uniform int srafa[${JM.length}];uniform float papir,meritko;out vec4 o;
float h(vec2 v){v=fract(v*vec2(.1031,.1030));v+=dot(v,v.yx+33.33);return fract((v.x+v.y)*v.x);}
float ln(float x,float per,float w){float a=max(fwidth(x),1e-5),d=abs(fract(x/per)-.5)*per;return clamp((max(w,a)*.5-d)/a+.5,0.,1.)*min(1.,per/(a*3.));}
void main(){if(m<0){o=vec4(.04,.04,.05,1.);return;}vec3 b=pow(barva[m],vec3(1./2.2));int k=srafa[m];vec2 u=uv/meritko;float t=0.,a=(u.x+u.y)*.7071,c=(u.x-u.y)*.7071;
 if(k==1){t=ln(a,.09,.003);float q=fract(c/.07);t=max(t,ln(a+.045,.09,.003)*(step(q,.55)+step(.72,q)*step(q,.83)));}
 else if(k==2)t=ln(a,.06,.003)*step(fract(c/.07),.6);
 else if(k==3)t=ln(c,.035,.002);
 else if(k==4){float z=abs(fract(u.x/.08)-.5)*.16,w=abs(fract(u.y/.08)-.5)*.16;t=max(ln(u.y+z,.08,.002),ln(u.x+w,.08,.0012)*.5);}
 else if(k==5){vec2 v=u*16.,i=floor(v),f=fract(v);float d1=9.,d2=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),q=i+g;float l=length(g+vec2(h(q),h(q+17.3))*.8+.1-f);if(l<d1){d2=d1;d1=l;}else if(l<d2)d2=l;}float aa=max(fwidth(v.x)+fwidth(v.y),.01);t=(1.-smoothstep(.05,.05+aa,d2-d1))*min(1.,.6/aa);}
 else if(k==6){float g=fract(a/.3);t=ln(a,.03,.003)*step(g,.3);}
 else if(k==7)t=ln(u.y+.004*sin(u.x*30.),.012,.0012);
 else if(k==8)t=max(ln(a,.02,.001),ln(c,.02,.001));
 else if(k==9)t=ln(c,.018,.0012);
 vec3 x=papir>.5?(k>0?mix(mix(vec3(.985),b,.16),vec3(.08),t):mix(b,vec3(.08),.25)):b*(k>0?1.-.10*t:1.);o=vec4(mix(x,vec3(1.,.72,.2),zv*.3),1.);}`;
const VO = `#version 300 es
precision highp float;precision highp int;out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;gl_Position=vec4(q,.99999,1.);}`, FO = `#version 300 es
precision highp float;precision highp int;in vec2 q;uniform vec3 vp,vn,vv,slunce;uniform float podzemi,rentgen;out vec4 o;void main(){vec3 r=normalize(vp+vn*q.x+vv*q.y);vec3 c=mix(vec3(.78,.87,.95),vec3(.30,.52,.85),clamp(r.z*1.4,0.,1.));c=mix(c,vec3(.60,.69,.76),clamp(-r.z*6.,0.,1.));float s=max(dot(r,slunce),0.);c+=vec3(1.,.9,.7)*(pow(s,900.)+pow(s,12.)*.12);c=mix(c,vec3(.05,.08,.13)+max(r.z,0.)*vec3(.03,.05,.09),rentgen);o=vec4(mix(c,rentgen>.5?vec3(.04,.06,.09):vec3(.13,.11,.10),podzemi),1.);}`;
const nasob = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
const pohledM = (e, s, u) => { const z = s.map(q => -q), x = [u[1] * z[2] - u[2] * z[1], u[2] * z[0] - u[0] * z[2], u[0] * z[1] - u[1] * z[0]], l = hypot(...x); x.forEach((_, i) => { x[i] /= l; }); const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -d(x, e), -d(y, e), -d(z, e), 1]); };
const STROP = .4; // nejvyšší krytí skrytých prvků v rentgenu dohromady
class Zobrazeni {
  constructor(platno) {
    const g = this.g = platno.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' }); if (!g) throw new Error('Prohlížeč neumí WebGL2.'); this.platno = platno;
    const prog = (v, f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(q)); g.attachShader(p, q); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); const u = {}, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = g.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = g.getUniformLocation(p, a); } return { p, u }; };
    this.hl = prog(VS, FS); this.st = prog(VS, `#version 300 es\nprecision highp float;precision highp int;void main(){}`); this.hr = prog(VSh, FSh); this.ob = prog(VO, FO); this.re = prog(VR, FR); g.useProgram(this.re.p); g.uniform3fv(this.re.u.barva, JM.flatMap(k => hex(MAT[k][0]))); g.uniform1iv(this.re.u.srafa, JM.map(k => SRAFA[k] || 0)); this.bR = g.createBuffer(); this.vaoR = g.createVertexArray(); g.bindVertexArray(this.vaoR); g.bindBuffer(g.ARRAY_BUFFER, this.bR); for (const [n, k, o] of [['p', 3, 0], ['q', 4, 12]]) { const l = g.getAttribLocation(this.re.p, n); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, k, g.FLOAT, false, 28, o); } g.bindVertexArray(null); this.pocetR = 0;
    const l = hypot(-.55, -.62, .95); this.slunce = [.55 / l, -.62 / l, .95 / l]; this.prazdne = g.createVertexArray();
    g.useProgram(this.hl.p); g.uniform3fv(this.hl.u.barva, JM.flatMap(k => hex(MAT[k][0]))); g.uniform2fv(this.hl.u.vzor, JM.flatMap(k => [MAT[k][1], MAT[k][2]])); for (const p of [this.hl, this.st]) { g.useProgram(p.p); g.uniform1fv(p.u.alfa, JM.map(k => MAT[k][3] || 1)); }
    this.R = 3072; this.sT = g.createTexture(); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, this.sT); g.texImage2D(g.TEXTURE_2D, 0, g.DEPTH_COMPONENT24, this.R, this.R, 0, g.DEPTH_COMPONENT, g.UNSIGNED_INT, null); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); this.sF = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.sF); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, this.sT, 0); g.drawBuffers([g.NONE]); g.bindFramebuffer(g.FRAMEBUFFER, null);
    const s = this.slunce, oko = [2 + s[0] * 60, 1 + s[1] * 60, s[2] * 60], r = 26, n = 10, d = 110; this.SVP = nasob(new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (d - n), 0, 0, 0, -(d + n) / (d - n), 1]), pohledM(oko, s.map(q => -q), [0, 0, 1])); this.stinStary = true;
    this.tS = g.createTexture();
  }
  nahraj(prvky) { // síť všech prvků v jednom bufferu
    const g = this.g, v = [], h = []; this.rozsahy = [];
    prvky.forEach((e, id) => { const m = JM.indexOf(e.m); if (m < 0) throw new Error(`${e.n}: neznámý materiál ${e.m}`); const od = v.length / 8; for (const t of e.t) S.trojuhelniky(t, (a, b, c, n1, n2, n3) => { for (const [p, n] of [[a, n1], [b, n2], [c, n3]]) v.push(p[0], p[1], p[2], n[0], n[1], n[2], m, id); }, e.v === 'fasada' ? null : (a, b) => h.push(...a, id, ...b, id)); this.rozsahy.push([od, v.length / 8]); });
    this.data = new Float32Array(v); this.pocet = v.length / 8; this.pocetH = h.length / 4; const vao = (data, prog, at, krok) => { const a = g.createVertexArray(), b = g.createBuffer(); g.bindVertexArray(a); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW); for (const [n, k, o] of at) { const l = g.getAttribLocation(prog.p, n); if (l < 0) continue; g.enableVertexAttribArray(l); g.vertexAttribPointer(l, k, g.FLOAT, false, krok * 4, o * 4); } g.bindVertexArray(null); return a; };
    this.vao = vao(this.data, this.hl, [['p', 3, 0], ['n', 3, 3], ['mi', 2, 6]], 8); this.vaoS = vao(this.data, this.st, [['p', 3, 0], ['n', 3, 3], ['mi', 2, 6]], 8); this.vaoH = vao(new Float32Array(h), this.hr, [['p', 3, 0], ['id', 1, 3]], 4); this.vyska = Math.ceil(prvky.length / 256); this.stavy = new Uint8Array(256 * this.vyska * 4); this.zmenStav();
  }
  zmenStav() { const g = this.g; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.tS); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, 256, this.vyska, 0, g.RGBA, g.UNSIGNED_BYTE, this.stavy); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST); this.stinStary = true; }
  plochyRezu(d) { const g = this.g; this.pocetR = d ? d.length / 7 : 0; if (!d) return; g.bindBuffer(g.ARRAY_BUFFER, this.bR); g.bufferData(g.ARRAY_BUFFER, d, g.DYNAMIC_DRAW); }
  zvyrazni(id) { if (this.zvyr === id) return; const g = this.g, z = (i, k) => { if (i >= 0 && i * 4 < this.stavy.length) { this.stavy[i * 4 + 1] = k; g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.tS); g.texSubImage2D(g.TEXTURE_2D, 0, i % 256, i >> 8, 1, 1, g.RGBA, g.UNSIGNED_BYTE, this.stavy.subarray(i * 4, i * 4 + 4)); } }; z(this.zvyr, 0); this.zvyr = id; z(id, 255); }
  kresli(c) { // c: oko, smer, zorny uhel, rez, svit, rentgen, podzemi
    const g = this.g, w = this.platno.width, h = this.platno.height, f = 1 / tan(c.zorne / 2), n = .05, d = 260, pr = new Float32Array([f * h / w, 0, 0, 0, 0, f, 0, 0, 0, 0, (d + n) / (n - d), -1, 0, 0, 2 * d * n / (n - d), 0]), M = pohledM(c.oko, c.smer, [0, 0, 1]), VP = this.VP = nasob(pr, M); g.enable(g.DEPTH_TEST); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.tS); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, null);
    if (this.stinStary) { this.stinStary = false; g.bindFramebuffer(g.FRAMEBUFFER, this.sF); g.viewport(0, 0, this.R, this.R); g.clear(g.DEPTH_BUFFER_BIT); g.useProgram(this.st.p); g.uniformMatrix4fv(this.st.u.VP, false, this.SVP); g.uniform1i(this.st.u.stav, 0); g.uniform1i(this.st.u.pruchod, 2); g.bindVertexArray(this.vaoS); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(2, 4); g.drawArrays(g.TRIANGLES, 0, this.pocet); g.disable(g.POLYGON_OFFSET_FILL); g.bindFramebuffer(g.FRAMEBUFFER, null); }
    g.viewport(0, 0, w, h); g.clearColor(.5, .6, .7, 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.bindTexture(g.TEXTURE_2D, this.sT);
    g.disable(g.DEPTH_TEST); g.useProgram(this.ob.p); const a = 1 / f, X = [M[0], M[4], M[8]], Y = [M[1], M[5], M[9]]; g.uniform3fv(this.ob.u.vp, c.smer); g.uniform3fv(this.ob.u.vn, X.map(q => q * a * w / h)); g.uniform3fv(this.ob.u.vv, Y.map(q => q * a)); g.uniform3fv(this.ob.u.slunce, this.slunce); g.uniform1f(this.ob.u.podzemi, c.podzemi ? 1 : 0); g.uniform1f(this.ob.u.rentgen, c.rentgen ? 1 : 0); g.bindVertexArray(this.prazdne); g.drawArrays(g.TRIANGLES, 0, 3); g.enable(g.DEPTH_TEST);
    const u = this.hl.u; g.useProgram(this.hl.p); g.uniformMatrix4fv(u.VP, false, VP); g.uniformMatrix4fv(u.SVP, false, this.SVP); g.uniform3fv(u.oko, c.oko); g.uniform3fv(u.slunce, this.slunce); g.uniform4fv(u.rez, c.rez || [0, 0, 0, 1e9]); g.uniform1f(u.svit, c.svit); g.uniform1f(u.rentgen, c.rentgen ? 1 : 0); g.uniform1i(u.stav, 0); g.uniform1i(u.stin, 1);
    g.uniform1i(u.pruchod, 0); g.bindVertexArray(this.vao); g.drawArrays(g.TRIANGLES, 0, this.pocet);
    // řezové plochy vidí jen ten, kdo stojí na odříznuté straně
    if (this.pocetR && c.rez && c.oko[0] * c.rez[0] + c.oko[1] * c.rez[1] + c.oko[2] * c.rez[2] > c.rez[3]) { g.useProgram(this.re.p); g.uniformMatrix4fv(this.re.u.VP, false, VP); g.uniform1i(this.re.u.stav, 0); g.uniform1f(this.re.u.papir, c.srafy ? 1 : 0); const bod = 2 / f / h * max(.5, c.oko[0] * c.rez[0] + c.oko[1] * c.rez[1] + c.oko[2] * c.rez[2] - c.rez[3]) * Math.min(2, window.devicePixelRatio || 1); g.uniform1f(this.re.u.meritko, 2 ** max(0, Math.ceil(Math.log2(bod / .009)))); g.bindVertexArray(this.vaoR); g.drawArrays(g.TRIANGLES, 0, this.pocetR); }
    // Rentgen: skryté prvky přidávají světlo s útlumem. Zbývající díl drží alfa obrazu, součet se blíží STROPU a nikdy ho nepřekročí, ať je za sebou vrstev kolik chce.
    const hrany = d => { g.useProgram(this.hr.p); g.uniformMatrix4fv(this.hr.u.VP, false, VP); g.uniform3fv(this.hr.u.oko, c.oko); g.uniform4fv(this.hr.u.rez, c.rez || [0, 0, 0, 1e9]); g.uniform1i(this.hr.u.stav, 0); g.uniform1f(this.hr.u.rentgen, c.rentgen ? 1 : 0); g.uniform1i(this.hr.u.duch, d); g.uniform1f(this.hr.u.strop, STROP); g.bindVertexArray(this.vaoH); g.drawArrays(g.LINES, 0, this.pocetH); }, plochy = d => { g.useProgram(this.hl.p); g.uniform1i(u.pruchod, 1); g.uniform1i(u.duch, d); g.uniform1f(u.strop, STROP); g.bindVertexArray(this.vao); g.drawArrays(g.TRIANGLES, 0, this.pocet); g.uniform1i(u.duch, 0); };
    g.enable(g.BLEND); g.depthMask(false); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ZERO, g.ONE);
    if (c.rentgen) { hrany(1); plochy(1); g.blendFuncSeparate(g.DST_ALPHA, g.ONE, g.ZERO, g.ONE_MINUS_SRC_ALPHA); plochy(2); hrany(2); g.colorMask(false, false, false, true); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); g.colorMask(true, true, true, true); } else { hrany(0); plochy(0); }
    g.depthMask(true); g.disable(g.BLEND); g.bindVertexArray(null);
  }
  naPlatno(p) { const V = this.VP, w = V[3] * p[0] + V[7] * p[1] + V[11] * p[2] + V[15]; if (w <= .05) return null; return [((V[0] * p[0] + V[4] * p[1] + V[8] * p[2] + V[12]) / w * .5 + .5), (.5 - (V[1] * p[0] + V[5] * p[1] + V[9] * p[2] + V[13]) / w * .5), w]; }
}
Object.assign(S, { Zobrazeni, MAT, matIndex: n => JM.indexOf(n) });
})();
