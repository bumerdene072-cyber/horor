const vertex = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0., 1.); }`;

const fragment = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 size, orbit;
uniform float time, kind, phase;
const float PI = 3.14159265;
mat2 rotate(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
float hash(vec3 p) {
  p = fract(p * .3183099 + .17);
  p *= 17.;
  return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
}
float noise(vec3 p) {
  vec3 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
    mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
    mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
vec2 box(vec3 point, vec3 halfSize, float material) {
  vec3 p=abs(point)-halfSize;
  return vec2(length(max(p,0.))+min(max(p.x,max(p.y,p.z)),0.)-.016,material);
}
vec2 nearer(vec2 a,vec2 b) { return a.x<b.x?a:b; }
vec3 cardPoint(vec3 p, float i) {
  p -= vec3(i*.53, .17-.21*abs(i), .45-.30*abs(i));
  p.xy=rotate(.23*i)*p.xy;
  p.xz=rotate(.25*i)*p.xz;
  return p;
}
vec2 scene(vec3 p) {
  if(kind==2.) {
    vec2 hit=vec2(10.,0.);
    for(int j=-1;j<=1;j++) {
      float i=float(j);
      hit=nearer(hit,box(cardPoint(p,i),vec3(.40,.64,.026),5.+i));
    }
    return hit;
  }
  float radius=kind==1.?.69:.90;
  if(kind==3.) radius=.40;
  vec2 hit=vec2(length(p)-radius,1.);
  vec3 a=p;
  a.xy=rotate(.29)*a.xy;
  a.yz=rotate(kind==1.?.60:.36)*a.yz;
  float r=length(a.xz);
  if(kind==0.) {
    return nearer(hit,vec2(length(vec2(r-1.42,a.y))-.005,3.));
  }
  if(kind==1.) {
    hit=nearer(hit,vec2(max(abs(a.y)-.006,max(1.12-r,r-1.57)),2.));
  } else {
    hit=nearer(hit,vec2(length(vec2(r-1.52,a.y))-.013,3.));
  }
  vec3 b=p;
  b.xy=rotate(-.70)*b.xy;
  b.yz=rotate(.70)*b.yz;
  hit=nearer(hit,vec2(length(vec2(length(b.xz)-1.37,b.y))-.009,3.));
  if(kind==1.) {
    vec3 c=p;
    c.xy=rotate(1.15)*c.xy;
    hit=nearer(hit,vec2(length(vec2(length(c.xz)-1.58,c.y))-.009,3.));
  }
  return hit;
}
void main() {
  vec2 uv=(2.*gl_FragCoord.xy-size)/min(size.x,size.y);
  vec3 eye=vec3(0.,0.,4.6), ray=normalize(vec3(uv,-2.66));
  eye.yz=rotate(orbit.y)*eye.yz; ray.yz=rotate(orbit.y)*ray.yz;
  eye.xz=rotate(orbit.x)*eye.xz; ray.xz=rotate(orbit.x)*ray.xz;
  float dist=2.25; vec2 hit;
  for(int i=0;i<68;i++) {
    hit=scene(eye+ray*dist);
    if(hit.x<.003 || dist>7.) break;
    dist+=max(.002,hit.x*.88);
  }
  if(hit.x>=.003 || dist>7.) {
    float halo=.23*exp(-2.8*length(uv));
    gl_FragColor=vec4(.47,.29,.88,halo); return;
  }
  vec3 p=eye+ray*dist;
  vec2 e=vec2(.005,0.);
  vec3 n=normalize(vec3(scene(p+e.xyy).x-scene(p-e.xyy).x,
    scene(p+e.yxy).x-scene(p-e.yxy).x,scene(p+e.yyx).x-scene(p-e.yyx).x));
  vec3 light=normalize(vec3(-.55,.65,.60));
  if(kind==0. && phase>=0.) {
    light=phase==0.?vec3(0,0,-1):phase==1.?vec3(1,0,0):phase==2.?vec3(0,0,1):vec3(-1,0,0);
    light.yz=rotate(orbit.y)*light.yz;
    light.xz=rotate(orbit.x)*light.xz;
  }
  float lit=max(dot(n,light),0.);
  float rim=pow(1.-clamp(dot(-ray,n),0.,1.),2.4);
  vec3 color;
  if(hit.y==1.) {
    vec3 q=p; q.xz=rotate(time*.08)*q.xz;
    float texture=noise(q*6.)*.59+noise(q*17.)*.27+noise(q*38.)*.14;
    if(kind==0.) {
      float craters=smoothstep(.19,.48,noise(q*11.));
      color=mix(vec3(.14,.145,.19),vec3(.77,.76,.83),texture*.72+craters*.28);
      color=color*(.10+lit*.98)+vec3(.21,.19,.40)*rim*.18;
    } else {
      float cloud=sin(p.y*38.+texture*4.)*.5+.5;
      color=mix(vec3(.14,.055,.29),vec3(.74,.47,.88),texture*.55+cloud*.39);
      color=color*(.23+lit*.87)+vec3(.48,.24,.91)*rim*.46;
    }
  } else if(hit.y<4.) {
    float r=length(p);
    float band=.60+.28*sin(r*172.)+.12*sin(r*407.);
    float edge=exp(-65.*abs(r-1.52));
    color=mix(vec3(.19,.11,.37),vec3(.78,.61,1.),band)*(.47+lit*.48)+edge*.19;
    if(hit.y==3.) color=vec3(.69,.52,.96)*(.64+lit*.36);
  } else {
    vec2 face=cardPoint(p,hit.y-5.).xy;
    vec2 q=abs(face);
    float border=min(.36-q.x,.59-q.y);
    float outline=1.-smoothstep(.005,.013,abs(border));
    float circle=1.-smoothstep(.006,.015,abs(length(face)-.231));
    float diamond=1.-smoothstep(.005,.014,abs(q.x+q.y*.77-.16));
    float rays=pow(abs(cos(atan(face.y,face.x)*8.)),20.)*(1.-smoothstep(.18,.29,length(face)));
    color=mix(vec3(.105,.066,.19),vec3(.91,.72,.54),clamp(outline+circle+diamond+rays*.32,0.,1.));
    color=color*(.58+lit*.42)+vec3(.42,.24,.71)*rim*.35;
  }
  gl_FragColor=vec4(color,1.);
}`;

export function mountAtlas(host, {kind, label, resetLabel, pauseLabel, resumeLabel}) {
  let labels = {label, resetLabel, pauseLabel, resumeLabel};
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", {antialias:false, depth:false, premultipliedAlpha:false, powerPreference:"low-power"});
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn("Atlas renderer:", gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      gl.deleteProgram(program);
      return null;
    }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn("Atlas renderer:", gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  const geometry = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, geometry);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,3,-1,-1,3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const uniforms = Object.fromEntries(["size","orbit","time","kind","phase"].map(name => [name,gl.getUniformLocation(program,name)]));
  gl.uniform1f(uniforms.kind, {moon:0,horary:1,tarot:2,zodiac:3,"birth-chart":3,compatibility:1}[kind] ?? 1);
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", label);
  const controls = document.createElement("div");
  controls.className = "atlas-controls";
  const reset = document.createElement("button");
  reset.type = "button";
  reset.textContent = resetLabel;
  const pause = document.createElement("button");
  pause.type = "button";
  pause.textContent = pauseLabel;
  controls.append(pause,reset);
  host.append(canvas,controls);
  host.dataset.live = "";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const initial = {yaw:0,pitch:0};
  const view = {...initial};
  let frame = 0, visible = false, paused = false, pointer, phase = -1, elapsed = 0, last;
  function schedule() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    if (!visible || document.hidden || gl.isContextLost()) return;
    const animate = !paused && !reduced.matches;
    if (animate && last !== undefined && now-last<30) { schedule(); return; }
    if (animate && last !== undefined) elapsed += Math.min(60,now-last)/1000;
    last = now;
    const {clientWidth:w,clientHeight:h} = canvas;
    if (!w || !h) return;
    const scale = Math.min(devicePixelRatio || 1,1,Math.sqrt(425000/(w*h)));
    const width = Math.max(1,Math.round(w*scale)), height = Math.max(1,Math.round(h*scale));
    if (width !== canvas.width || height !== canvas.height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0,0,width,height);
    }
    gl.uniform2f(uniforms.size,width,height);
    gl.uniform2f(uniforms.orbit,view.yaw+(phase<0?Math.sin(elapsed*.45)*.23:0),view.pitch);
    gl.uniform1f(uniforms.phase,phase);
    gl.uniform1f(uniforms.time,elapsed);
    gl.drawArrays(gl.TRIANGLES,0,3);
    if (animate) schedule();
  }
  function steer(x,y) {
    view.yaw += x;
    view.pitch = Math.max(-1.1,Math.min(1.1,view.pitch+y));
    schedule();
  }
  canvas.addEventListener("pointerdown",event => {
    if (!event.isPrimary || event.button!==0) return;
    pointer = [event.clientX,event.clientY];
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove",event => {
    if (!pointer || !event.isPrimary) return;
    steer((event.clientX-pointer[0])*.009,(event.clientY-pointer[1])*.009);
    pointer = [event.clientX,event.clientY];
  });
  canvas.addEventListener("lostpointercapture",() => {pointer = null;});
  canvas.addEventListener("keydown",event => {
    const directions = {ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,-.15],ArrowDown:[0,.15]};
    if (!Object.hasOwn(directions,event.key)) return;
    event.preventDefault();
    steer(...directions[event.key]);
  });
  reset.addEventListener("click",() => {Object.assign(view,initial); elapsed = 0; schedule();});
  pause.addEventListener("click",() => {
    paused = !paused;
    pause.textContent = paused ? labels.resumeLabel : labels.pauseLabel;
    schedule();
  });
  function updateMotion() {
    pause.hidden = reduced.matches;
    schedule();
  }
  reduced.addEventListener("change",updateMotion);
  updateMotion();
  document.addEventListener("visibilitychange",schedule);
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  intersection.observe(canvas);
  new ResizeObserver(schedule).observe(canvas);
  canvas.addEventListener("webglcontextlost",() => {
    delete host.dataset.live;
    canvas.hidden = true;
    controls.hidden = true;
  });
  return {
    setPhase(next) {phase = next; schedule();},
    setLabels(next) {
      labels = next;
      canvas.setAttribute("aria-label", labels.label);
      reset.textContent = labels.resetLabel;
      pause.textContent = paused ? labels.resumeLabel : labels.pauseLabel;
    },
  };
}
