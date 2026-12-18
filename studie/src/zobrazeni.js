// Zobrazení: čisté WebGL2. Všechny prvky jsou kopie jedné krychle nebo válce kreslené najednou.
(function (G) {
  'use strict';
  const F = 9; // čísel na kopii: poloha 3, rozměr 3, úhel, barva, vzor
  const VS = `#version 300 es
  in vec3 aP; in vec3 aN; in vec3 iP; in vec3 iR; in float iU; in vec4 iB; in float iV;
  uniform mat4 uVP; out vec3 vL; out vec3 vN; out vec3 vNs; out vec3 vR; out vec3 vW; out vec4 vB; flat out float vV;
  void main(){ vec3 p=aP,n=aN; if(iV>99.5){p=p.yzx;n=n.yzx;}
    vec3 l=p*iR; float c=cos(iU),s=sin(iU); vW=vec3(l.x*c-l.y*s,l.x*s+l.y*c,l.z)+iP;
    vL=l; vN=n; vNs=vec3(n.x*c-n.y*s,n.x*s+n.y*c,n.z); vR=iR; vB=iB; vV=mod(iV,100.); gl_Position=uVP*vec4(vW,1.); }`;
  const SVETLO = `
  uniform vec3 uOko; uniform float uMlha;
  vec3 nasvit(vec3 b, vec3 n, vec3 w){ float s=max(dot(n,normalize(vec3(-.45,-.65,.75))),0.); float h=.5+.5*n.z;
    vec3 c=b*(mix(vec3(.42,.40,.40),vec3(.58,.63,.70),h)+vec3(.50,.46,.38)*s);
    return mix(c,vec3(.79,.87,.94),(1.-exp(-distance(w,uOko)*.0018))*uMlha); }`;
  const FS = `#version 300 es
  precision highp float; in vec3 vL; in vec3 vN; in vec3 vNs; in vec3 vR; in vec3 vW; in vec4 vB; flat in float vV;
  uniform float uRez; uniform float uDuch; uniform float uValec; out vec4 o; ${SVETLO}
  void main(){ if(vW.z>uRez) discard;
    vec3 a=abs(vN); vec2 q,h; if(a.z>.7){q=vL.xy;h=vR.xy*.5;} else if(a.x>.7){q=vL.yz;h=vR.yz*.5;} else {q=vL.xz;h=vR.xz*.5;}
    vec3 b=vB.rgb; vec2 fw=fwidth(q); float f=max(fw.x,fw.y);
    if(vV==1. && a.z<.7){ vec2 k=vec2(.5,.25), r=(q+h)/k; r.x+=.5*mod(floor(r.y),2.); vec2 e=(.5-abs(fract(r)-.5))*k; b*=mix(1.,.80,(1.-smoothstep(.006,.006+f*1.5,min(e.x,e.y)))*clamp(1.-f*12.,0.,1.)); }
    if(vV==2.){ b*=.97+.05*fract(sin(dot(floor(q*25.),vec2(12.99,78.23)))*43758.5)*clamp(1.-f*12.,0.,1.); }
    if(vV==3.){ vec2 r=fract(q*8.)-.5; b*=1.-.13*(1.-smoothstep(.12,.2,length(r)))*clamp(1.-f*12.,0.,1.); }
    if(vV==4. && a.z>.7){ vec2 e=abs(fract((q+h)/(h*2.)*vec2(10.,6.))-.5); b=mix(b,vec3(.62,.70,.82),smoothstep(.46,.49,max(e.x,e.y))*.55*clamp(1.-f*8.,0.,1.)); }
    float hr=0.; if(uValec<.5){ vec2 e=h-abs(q); float m=min(e.x/max(fw.x,1e-6),e.y/max(fw.y,1e-6)); hr=(1.-smoothstep(.6,1.7,m))*clamp(min(h.x,h.y)/(f*3.)-.3,0.,1.); }
    if(uDuch>.5){ o=vec4(mix(b,vec3(1.),hr*.8),max(hr*.95,vB.a)); return; }
    vec3 c=nasvit(b,normalize(vNs),vW); o=vec4(mix(c,c*.32,hr*.8),vB.a); }`;
  const VT = `#version 300 es
  in vec3 aP; in vec4 aN; uniform mat4 uVP; out vec3 vW; out vec3 vN; flat out float vD;
  void main(){ vW=aP; vN=aN.xyz; vD=aN.w; gl_Position=uVP*vec4(aP,1.); }`;
  const FT = `#version 300 es
  precision highp float; in vec3 vW; in vec3 vN; flat in float vD; uniform float uRez; uniform float uKrok; uniform float uPruh; uniform vec2 uOsy; uniform sampler2D uFoto; uniform float uMaFoto; uniform float uPul; out vec4 o; ${SVETLO}
  void main(){ if(vW.z>uRez) discard; vec3 n=normalize(vN); vec3 b=vD>1.5?(n.z>.5?vec3(.70,.68,.66):vec3(.86,.85,.82)):vD>.5?vec3(.53,.40,.28):vec3(.50,.64,.36);
    if(vD>15.){ float c=floor(vD-16.+.5); vec3 q=vec3(floor(c/16384.),mod(floor(c/128.),128.),mod(c,128.))/127.; vec3 d=normalize(vW-uOko),m=gl_FrontFacing?n:-n; float l=max(0.,1.+dot(d,m)); vec3 e=nasvit(q,m,vW); o=vec4(mix(e,vec3(.80,.88,.95),pow(l,4.)*(q.b<.3&&q.r<.3?.65:.18)),1.); return; } // volný tvar: barva 3×7 bitů
    if(vD>1.5){ o=vec4(nasvit(b,n,vW),1.); return; }
    if(vD>.5 && n.z<.5) b*=.86+.08*sin(vW.z*9.);
    b*=.96+.07*fract(sin(dot(floor(vW.xy*4.),vec2(12.99,78.23)))*43758.5);
    if(vD<.5 && uMaFoto>.5){ vec4 t=texture(uFoto,(vW.xy+uPul)/(2.*uPul)); b=mix(b,pow(t.rgb,vec3(.85))*1.2,t.a); }
    vec2 g=vec2(vW.x*uOsy.x+vW.y*uOsy.y,-vW.x*uOsy.y+vW.y*uOsy.x);
    if(n.z>.5) for(int i=0;i<3;i++){ float k=i==0?uKrok:i==1?1.:5.; vec2 q=g/k,w=fwidth(q),e=abs(fract(q-.5)-.5)/w; b*=1.-(.10+.06*float(i))*(uMaFoto>.5?.45:1.)*(1.-min(min(e.x,e.y)*(i==2?.7:1.),1.))*clamp(1.-max(w.x,w.y)*3.,0.,1.); }
    o=vec4(nasvit(b,n,vW),uPruh); }`;
  const VO = `#version 300 es
  out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(v*2.-1.,.99999,1.); }`;
  const FO = `#version 300 es
  precision highp float; in vec2 v; uniform float uSklon; uniform float uPlan; out vec4 o;
  void main(){ float t=clamp((v.y-.5)*1.1+uSklon+.02,0.,1.); o=vec4(uPlan>.5?vec3(.90,.92,.93):mix(vec3(.79,.87,.94),vec3(.30,.54,.82),pow(t,.75)),1.); }`;

  function krychle() {
    const V = [];
    for (let o = 0; o < 3; o++) for (const s of [-1, 1]) {
      const n = [0, 0, 0]; n[o] = s; const a = (o + 1) % 3, b = (o + 2) % 3;
      const r = (u, v) => { const p = [0, 0, 0]; p[o] = s / 2; p[a] = u / 2; p[b] = v / 2; return [...p, ...n]; };
      const R = [r(-1, -1), r(1, -1), r(1, 1), r(-1, 1)]; for (const i of s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) V.push(...R[i]);
    }
    return new Float32Array(V);
  }
  function valec(N = 12) {
    const V = []; // osa podél x
    for (let i = 0; i < N; i++) {
      const a = i / N * 6.283185307, b = (i + 1) / N * 6.283185307, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)];
      const v = (x, q) => [x, q[0] / 2, q[1] / 2, 0, q[0], q[1]];
      V.push(...v(-.5, A), ...v(.5, B), ...v(.5, A), ...v(-.5, A), ...v(-.5, B), ...v(.5, B));
      for (const s of [-1, 1]) { const c = [s / 2, 0, 0, s, 0, 0], e = q => [s / 2, q[0] / 2, q[1] / 2, s, 0, 0]; V.push(...c, ...(s > 0 ? e(A) : e(B)), ...(s > 0 ? e(B) : e(A))); }
    }
    return new Float32Array(V);
  }

  class Zobrazeni {
    constructor(platno) {
      const gl = this.gl = platno.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' });
      if (!gl) throw new Error('Prohlížeč nemá WebGL2');
      this.platno = platno;
      this.pP = this.program(VS, FS); this.pT = this.program(VT, FT); this.pO = this.program(VO, FO);
      this.sit = { k: this.sitka(krychle()), v: this.sitka(valec()) };
      this.kupy = { pevne: this.kupa('k'), valce: this.kupa('v'), sklo: this.kupa('k'), cary: this.kupa('k'), rez: this.kupa('k'), rezV: this.kupa('v'), duch: this.kupa('k') };
      this.misto = new Map(); this.prazdne = gl.createVertexArray();
      this.casovac = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.dotazy = []; this.gpu = 0;
      this.dlazdice = [];
      gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }
    program(v, f) {
      const gl = this.gl, p = gl.createProgram();
      for (const [t, z] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
        const s = gl.createShader(t); gl.shaderSource(s, z); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s);
      }
      ['aP', 'aN', 'iP', 'iR', 'iU', 'iB', 'iV'].forEach((n, i) => gl.bindAttribLocation(p, i, n)); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
      return { p, u };
    }
    sitka(d) { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return { b, n: d.length / 6 }; }
    kupa(sit) {
      const gl = this.gl, k = { sit: this.sit[sit], vao: gl.createVertexArray(), buf: gl.createBuffer(), n: 0, kap: 0, volne: [], od: Infinity, po: -1 };
      gl.bindVertexArray(k.vao); gl.bindBuffer(gl.ARRAY_BUFFER, k.sit.b);
      for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
      gl.bindBuffer(gl.ARRAY_BUFFER, k.buf);
      [[2, 3, 0], [3, 3, 12], [4, 1, 24], [5, 4, 28, 1], [6, 1, 32]].forEach(([i, n, o, b]) => {
        gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, b ? gl.UNSIGNED_BYTE : gl.FLOAT, !!b, F * 4, o); gl.vertexAttribDivisor(i, 1);
      });
      this.zvetsi(k, 256); return k;
    }
    zvetsi(k, kap) {
      const f = new Float32Array(kap * F); if (k.f) f.set(k.f);
      k.f = f; k.b = new Uint8Array(f.buffer); k.kap = kap; k.novy = true;
    }
    zapis(k, i, t) {
      const o = i * F, f = k.f; f[o] = t.x / 1000; f[o + 1] = t.y / 1000; f[o + 2] = t.z / 1000;
      f[o + 3] = t.l / 1000; f[o + 4] = t.w / 1000; f[o + 5] = t.h / 1000; f[o + 6] = t.u;
      k.b.set(t.barva, o * 4 + 28); f[o + 8] = (t.vzor || 0) + (t.valec === 2 ? 100 : 0);
      if (i < k.od) k.od = i; if (i > k.po) k.po = i;
    }
    pridej(k, t) { const i = k.volne.length ? k.volne.pop() : k.n++; if (i >= k.kap) this.zvetsi(k, k.kap * 2); this.zapis(k, i, t); return i; }
    pridejPrvek(id, T) { this.misto.set(id, T.map(t => { const k = t.valec ? this.kupy.valce : t.sklo ? this.kupy.sklo : this.kupy.pevne; return [k, this.pridej(k, t)]; })); }
    smazPrvek(id) {
      for (const [k, i] of this.misto.get(id) || []) { k.f.fill(0, i * F, i * F + F); k.volne.push(i); if (i < k.od) k.od = i; if (i > k.po) k.po = i; }
      this.misto.delete(id);
    }
    vymen(k, T) { k.n = 0; k.volne = []; for (const t of T) this.pridej(k, t); }
    nahraj(k) {
      const gl = this.gl; if (!k.novy && k.po < k.od) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, k.buf);
      if (k.novy) gl.bufferData(gl.ARRAY_BUFFER, k.f, gl.DYNAMIC_DRAW); else gl.bufferSubData(gl.ARRAY_BUFFER, k.od * F * 4, k.f, k.od * F, (k.po - k.od + 1) * F);
      k.novy = false; k.od = Infinity; k.po = -1;
    }

    // Podklad terénu (snímek, katastr) nakreslený na plátno
    podklad(p) {
      const gl = this.gl; if (!p) { this.maFoto = false; return; }
      if (!this.foto) this.foto = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.foto); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const a = gl.getExtension('EXT_texture_filter_anisotropic'); if (a) gl.texParameterf(gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      this.maFoto = true;
    }
    // Okolní domy: svislé stěny a plochá střecha; jen pro orientaci, nejsou součást stavby
    okoli(domy) {
      const V = [], m = 1e-3;
      for (const d of domy) {
        const a = d.z * m, b = d.vrch * m;
        d.rings.forEach((r, k) => {
          let pl = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; pl += p[0] * q[1] - q[0] * p[1]; }); const R = (pl > 0) === (k === 0) ? r : [...r].reverse();
          R.forEach((p, i) => { const q = R[(i + 1) % R.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, N = [(q[1] - p[1]) / L, (p[0] - q[0]) / L, 0, 2], x = (c, z) => V.push(c[0] * m, c[1] * m, z, ...N); x(p, a); x(q, a); x(q, b); x(p, a); x(q, b); x(p, b); });
        });
        for (const p of G.OpenStavby.trojuhelniky(d.rings)) V.push(p[0] * m, p[1] * m, b, 0, 0, 1, 2);
      }
      const gl = this.gl; if (!this.sousedi) this.sousedi = this.pole();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.sousedi.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW); this.sousedi.n = V.length / 7;
    }
    // Volný tvar ze souboru: trojúhelníky s hladkými normálami, jen k prohlížení
    vize(v) {
      const gl = this.gl, V = []; if (!this.tvar) this.tvar = this.pole();
      for (const c of v ? v.casti : []) {
        const P = c.body, T = c.troj, N = new Float32Array(P.length), q = 16 + (c.barva[0] >> 1) * 16384 + (c.barva[1] >> 1) * 128 + (c.barva[2] >> 1);
        for (let i = 0; i < T.length; i += 3) { const [a, b, d] = [T[i] * 3, T[i + 1] * 3, T[i + 2] * 3], u = [P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], w = [P[d] - P[a], P[d + 1] - P[a + 1], P[d + 2] - P[a + 2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const k of [a, b, d]) for (let j = 0; j < 3; j++) N[k + j] += n[j]; }
        for (const i of T) { const k = i * 3, L = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; V.push(P[k] / 1000, P[k + 1] / 1000, P[k + 2] / 1000, N[k] / L, N[k + 1] / L, N[k + 2] / L, q); }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.tvar.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW); this.tvar.n = V.length / 7;
    }
    pole() {
      const gl = this.gl, q = { vao: gl.createVertexArray(), b: gl.createBuffer(), n: 0 };
      gl.bindVertexArray(q.vao); gl.bindBuffer(gl.ARRAY_BUFFER, q.b); gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12); return q;
    }

    // Terén po dlaždicích 40×40 buněk; po výkopu se přestaví jen dotčené
    teren(T, bunky) {
      const D = 40, N = T.n / D, gl = this.gl;
      if (!bunky) { for (const d of this.dlazdice) { gl.deleteBuffer(d.b); gl.deleteVertexArray(d.vao); } this.dlazdice = []; this.pulTerenu = T.pul / 1000; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) this.dlazdice_(T, i, j, D, N); return; }
      const S = new Set();
      for (const b of bunky) { const i = b % T.n, j = (b / T.n) | 0; for (const [a, c] of [[0, 0], [-1, 0], [0, -1]]) if (i + a >= 0 && j + c >= 0) S.add(((j + c) / D | 0) * N + ((i + a) / D | 0)); }
      for (const s of S) this.dlazdice_(T, s % N, s / N | 0, D, N);
    }
    dlazdice_(T, di, dj, D, N) {
      const gl = this.gl, V = [], K = T.krok, m = 1e-3, n = T.n, p = T.pul, spod = Math.min(T.vrch[0], T.vrch[n], T.vrch[T.vrch.length - 1], -2000) - 4000;
      // Nedotčená dlaždice se kreslí po 1 m, kopaná po 250 mm
      let H = 4; for (let j = dj * D; j <= Math.min(n - 1, (dj + 1) * D) && H > 1; j++) for (let i = di * D; i <= Math.min(n - 1, (di + 1) * D); i++) { const d = T.dno[j * n + i]; if (d === d) { H = 1; break; } }
      const k = K, W = K * H, hr = (i, j) => T.vrch[j * (n + 1) + i], rohy = H === 1 ? (i, j) => T.rohy(i, j) : (i, j) => [hr(i, j), hr(i + H, j), hr(i + H, j + H), hr(i, j + H)];
      const bod = (x, y, z, N) => V.push(x * m, y * m, z * m, N[0], N[1], N[2], N[3]);
      const stena = (x1, y1, a1, b1, x2, y2, a2, b2, N) => { if (Math.abs(a1 - b1) < .5 && Math.abs(a2 - b2) < .5) return; bod(x1, y1, a1, N); bod(x2, y2, a2, N); bod(x2, y2, b2, N); bod(x1, y1, a1, N); bod(x2, y2, b2, N); bod(x1, y1, b1, N); };
      for (let j = dj * D; j < (dj + 1) * D; j += H) for (let i = di * D; i < (di + 1) * D; i += H) {
        const r = rohy(i, j), x = i * k - p, y = j * k - p, d = T.dno[j * n + i], kop = d === d ? 1 : 0;
        const nx = (r[0] + r[3] - r[1] - r[2]) / (2 * W), ny = (r[0] + r[1] - r[2] - r[3]) / (2 * W), l = Math.hypot(nx, ny, 1), Q = [nx / l, ny / l, 1 / l, kop];
        bod(x, y, r[0], Q); bod(x + W, y, r[1], Q); bod(x + W, y + W, r[2], Q); bod(x, y, r[0], Q); bod(x + W, y + W, r[2], Q); bod(x, y + W, r[3], Q);
        if (H > 1) {
          if (i + H === n) stena(x + W, y, r[1], spod, x + W, y + W, r[2], spod, [1, 0, 0, 1]); if (j + H === n) stena(x, y + W, r[3], spod, x + W, y + W, r[2], spod, [0, 1, 0, 1]);
          if (!i) stena(x, y, r[0], spod, x, y + W, r[3], spod, [-1, 0, 0, 1]); if (!j) stena(x, y, r[0], spod, x + W, y, r[1], spod, [0, -1, 0, 1]);
          continue;
        }
        if (i + 1 < n) { const q = T.rohy(i + 1, j), s = r[1] > q[0] ? 1 : -1; stena(x + k, y, r[1], q[0], x + k, y + k, r[2], q[3], [s, 0, 0, 1]); } else stena(x + k, y, r[1], spod, x + k, y + k, r[2], spod, [1, 0, 0, 1]);
        if (j + 1 < n) { const q = T.rohy(i, j + 1), s = r[3] > q[0] ? 1 : -1; stena(x, y + k, r[3], q[0], x + k, y + k, r[2], q[1], [0, s, 0, 1]); } else stena(x, y + k, r[3], spod, x + k, y + k, r[2], spod, [0, 1, 0, 1]);
        if (!i) stena(x, y, r[0], spod, x, y + k, r[3], spod, [-1, 0, 0, 1]);
        if (!j) stena(x, y, r[0], spod, x + k, y, r[1], spod, [0, -1, 0, 1]);
      }
      let q = this.dlazdice[dj * N + di];
      if (!q) q = this.dlazdice[dj * N + di] = this.pole();
      gl.bindBuffer(gl.ARRAY_BUFFER, q.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.DYNAMIC_DRAW); q.n = V.length / 7;
    }

    kresli(kam) {
      const gl = this.gl, c = this.platno, r = Math.min(devicePixelRatio || 1, 2), W = Math.round(c.clientWidth * r), H = Math.round(c.clientHeight * r);
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      for (const k in this.kupy) this.nahraj(this.kupy[k]);
      let dotaz = null;
      if (this.casovac) {
        while (this.dotazy.length && gl.getQueryParameter(this.dotazy[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.dotazy.shift(); if (!gl.getParameter(this.casovac.GPU_DISJOINT_EXT)) this.gpu = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); }
        if (this.dotazy.length < 4) { dotaz = gl.createQuery(); gl.beginQuery(this.casovac.TIME_ELAPSED_EXT, dotaz); }
      }
      gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.BLEND); gl.depthMask(false); gl.useProgram(this.pO.p); gl.uniform1f(this.pO.u.uSklon, kam.sklon); gl.uniform1f(this.pO.u.uPlan, kam.plan ? 1 : 0); gl.bindVertexArray(this.prazdne); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
      const spol = u => { gl.uniformMatrix4fv(u.uVP, false, kam.vp); gl.uniform3fv(u.uOko, kam.oko); gl.uniform1f(u.uMlha, kam.plan ? 0 : 1); gl.uniform1f(u.uRez, kam.rez / 1000); };
      const teren = (pruh, co) => {
        gl.useProgram(this.pT.p); spol(this.pT.u); gl.uniform2f(this.pT.u.uOsy, Math.cos(kam.osy), Math.sin(kam.osy)); gl.uniform1f(this.pT.u.uKrok, kam.krok / 1000); gl.uniform1f(this.pT.u.uPruh, pruh); gl.uniform1f(this.pT.u.uMaFoto, this.maFoto ? 1 : 0); gl.uniform1f(this.pT.u.uPul, this.pulTerenu); if (this.maFoto) gl.bindTexture(gl.TEXTURE_2D, this.foto);
        for (const d of co) { gl.bindVertexArray(d.vao); gl.drawArrays(gl.TRIANGLES, 0, d.n); }
      };
      if (!kam.pruhledny) teren(1, this.dlazdice);
      if (this.sousedi && this.sousedi.n) teren(1, [this.sousedi]);
      if (this.tvar && this.tvar.n) teren(1, [this.tvar]);
      gl.useProgram(this.pP.p); spol(this.pP.u);
      const kus = (k, duch, val) => { if (!k.n) return; gl.uniform1f(this.pP.u.uDuch, duch); gl.uniform1f(this.pP.u.uValec, val); gl.bindVertexArray(k.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, k.sit.n, k.n); };
      const K = this.kupy; gl.enable(gl.CULL_FACE);
      kus(K.pevne, 0, 0); kus(K.valce, 0, 1); kus(K.cary, 0, 1);
      gl.uniform1f(this.pP.u.uRez, 1e6); kus(K.rez, 0, 0); kus(K.rezV, 0, 1); gl.uniform1f(this.pP.u.uRez, kam.rez / 1000);
      gl.enable(gl.BLEND); gl.depthMask(false);
      if (kam.pruhledny) { gl.disable(gl.CULL_FACE); teren(.28, this.dlazdice); gl.enable(gl.CULL_FACE); gl.useProgram(this.pP.p); }
      kus(K.sklo, 0, 0); gl.uniform1f(this.pP.u.uRez, 1e6); if (kam.skrz) gl.disable(gl.DEPTH_TEST); kus(K.duch, 1, 0); gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true); gl.disable(gl.CULL_FACE);
      if (dotaz) { gl.endQuery(this.casovac.TIME_ELAPSED_EXT); this.dotazy.push(dotaz); }
    }
  }

  // Rozklad mnohoúhelníku s otvory na trojúhelníky (ořezávání uší), vrací body po třech
  function trojuhelniky(rings) {
    const pl = r => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), kr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const V = []; const vne = rings.filter(r => r.length > 2 && pl(r) < 0), diry = rings.filter(r => r.length > 2 && pl(r) >= 0); if (!vne.length) { vne.push(...diry.splice(0)); } // ESRI: obrys po směru hodin
    const prot = (a, b, c, d) => kr(a, b, c) * kr(a, b, d) < 0 && kr(c, d, a) * kr(c, d, b) < 0;
    const vPoly = (r, p) => { let v = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) v = !v; return v; };
    for (const o of vne) {
      let P = pl(o) > 0 ? [...o] : [...o].reverse(); // proti směru hodin
      for (const h of diry.filter(h => vPoly(o, h[0]))) { // díra se připojí mostem
        const D = pl(h) < 0 ? h : [...h].reverse(); let nej = Infinity, a = 0, b = 0;
        P.forEach((p, i) => D.forEach((q, j) => { const v = Math.hypot(p[0] - q[0], p[1] - q[1]); if (v < nej && !P.some((s, k) => prot(p, q, s, P[(k + 1) % P.length])) && !D.some((s, k) => prot(p, q, s, D[(k + 1) % D.length]))) { nej = v; a = i; b = j; } }));
        P = [...P.slice(0, a + 1), ...D.slice(b), ...D.slice(0, b + 1), ...P.slice(a)];
      }
      for (let poj = P.length * P.length; P.length > 3 && poj > 0;) {
        let nasel = false;
        for (let i = 0; i < P.length; i++, poj--) {
          const a = P[(i + P.length - 1) % P.length], b = P[i], c = P[(i + 1) % P.length], k = kr(a, b, c);
          if (Math.abs(k) < 1) { P.splice(i, 1); nasel = true; break; }
          if (k < 0 || P.some(p => p !== a && p !== b && p !== c && !(p[0] === a[0] && p[1] === a[1]) && !(p[0] === b[0] && p[1] === b[1]) && !(p[0] === c[0] && p[1] === c[1]) && kr(a, b, p) >= 0 && kr(b, c, p) >= 0 && kr(c, a, p) >= 0)) continue;
          V.push(a, b, c); P.splice(i, 1); nasel = true; break;
        }
        if (!nasel) break;
      }
      if (P.length === 3) V.push(...P);
    }
    return V;
  }

  // Matice (sloupcově), metry
  const nasob = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
  const pohled = (o, p, n, v) => [p[0], n[0], -v[0], 0, p[1], n[1], -v[1], 0, p[2], n[2], -v[2], 0, -(p[0] * o[0] + p[1] * o[1] + p[2] * o[2]), -(n[0] * o[0] + n[1] * o[1] + n[2] * o[2]), v[0] * o[0] + v[1] * o[1] + v[2] * o[2], 1];
  const persp = (fov, as, n, f) => { const t = 1 / Math.tan(fov / 2); return [t / as, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; };
  const orto = (w, h, n, f) => [1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, 2 / (n - f), 0, 0, 0, (f + n) / (n - f), 1];
  Object.assign(G.OpenStavby, { Zobrazeni, trojuhelniky, mat: { nasob, pohled, persp, orto } });
})(globalThis);
