/* Fond « soie » de l'accueil, dessiné en WebGL.
   La lumière suit le curseur. S'arrête hors écran et si l'animation est désactivée. */
(function () {
  const cv = document.getElementById('silk');
  if (!cv) return;
  const gl = cv.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false });
  if (!gl) return;

  const vs = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const fs = `
  precision highp float;
  uniform vec2 r; uniform float t; uniform vec2 m; uniform vec3 lo, mid, hi;
  float h(vec2 p){
    for(int i=1;i<5;i++){
      float f=float(i);
      p.x+=.55/f*sin(f*1.7*p.y+t*.55+f*1.3);
      p.y+=.45/f*cos(f*1.35*p.x+t*.4+f*2.1);
    }
    return .5+.5*sin(p.x*1.5+p.y*1.9);
  }
  void main(){
    vec2 uv=gl_FragCoord.xy/r.y;
    vec2 p=uv*1.55+vec2(.4,0.);
    float e=.012;
    float c=h(p), dx=h(p+vec2(e,0.))-c, dy=h(p+vec2(0.,e))-c;
    vec3 n=normalize(vec3(-dx/e*.34,-dy/e*.34,1.));
    vec3 l=normalize(vec3((m-uv)*.9,.75));
    float d=max(dot(n,l),0.);
    float s=pow(max(dot(reflect(-l,n),vec3(0.,0.,1.)),0.),14.);
    vec3 col=mix(lo,mid,smoothstep(.12,.92,d));
    col=mix(col,hi,s*.85);
    float g=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
    gl_FragColor=vec4(col+(g-.5)*.012,1.);
  }`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(pr, 0, 'a');
  gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
  const u = {}; ['r', 't', 'm', 'lo', 'mid', 'hi'].forEach(k => u[k] = gl.getUniformLocation(pr, k));

  const pal = {
    light: [[.69, .75, .81], [.895, .92, .94], [1, 1, 1]],
    dark: [[.018, .032, .07], [.052, .088, .165], [.27, .38, .58]]
  };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let mouse = [1.2, .9], cur = [1.2, .9], on = true, raf = 0;

  function size() {
    const k = Math.min(1, 900 / cv.clientWidth);
    cv.width = Math.max(2, cv.clientWidth * k); cv.height = Math.max(2, cv.clientHeight * k);
    gl.viewport(0, 0, cv.width, cv.height);
  }
  function draw(now) {
    const c = pal[document.documentElement.dataset.theme] || pal.light;
    cur[0] += (mouse[0] - cur[0]) * .04; cur[1] += (mouse[1] - cur[1]) * .04;
    gl.uniform2f(u.r, cv.width, cv.height);
    gl.uniform1f(u.t, still ? 4 : now / 4200 + 4);
    gl.uniform2f(u.m, cur[0], cur[1]);
    gl.uniform3fv(u.lo, c[0]); gl.uniform3fv(u.mid, c[1]); gl.uniform3fv(u.hi, c[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(now) { raf = 0; draw(now); if (on && !still) raf = requestAnimationFrame(loop); }
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };

  size(); draw(0); kick();
  window.paintSilk = () => draw(performance.now());
  new ResizeObserver(() => { size(); draw(performance.now()); }).observe(cv);
  new IntersectionObserver(e => { on = e[0].isIntersecting; if (on) kick(); }).observe(cv);
  addEventListener('pointermove', e => {
    const b = cv.getBoundingClientRect();
    mouse = [(e.clientX - b.left) / b.height, 1 - (e.clientY - b.top) / b.height];
  }, { passive: true });
})();
