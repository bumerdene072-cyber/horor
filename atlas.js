const vertex = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0., 1.); }`;

/* The atlas traces lit surfaces in world space so every object can orbit. */
const fragment = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 size, orbit;
uniform float time, kind, phase, divisions;
const float PI=3.14159265;
const vec3 BRASS=vec3(.94,.70,.38);
const vec3 JADE=vec3(.36,.70,.59);
mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float hash(vec3 p){
  p=fract(p*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float noise(vec3 p){
  vec3 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
    mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
    mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
float sphere(vec3 eye,vec3 ray,vec3 center,float radius){
  vec3 d=eye-center;
  float b=dot(d,ray), disc=b*b-dot(d,d)+radius*radius;
  return disc<0.?100.:-b-sqrt(max(0.,disc));
}
vec3 bronze(float value){
  return mix(vec3(.22,.095,.031),BRASS,value);
}
void band(vec3 eye,vec3 ray,float tilt,float roll,float radius,float width,float style,
          inout float best,inout vec3 color){
  eye.xy=spin(roll)*eye.xy; ray.xy=spin(roll)*ray.xy;
  eye.yz=spin(tilt)*eye.yz; ray.yz=spin(tilt)*ray.yz;
  if(abs(ray.y)<.001) return;
  float t=-eye.y/ray.y;
  vec2 q=(eye+ray*t).xz;
  float r=length(q);
  if(t<=0. || t>=best) return;
  float a=atan(q.y,q.x);
  if(abs(r-radius)>width){
    if(style==2. && r>.69 && r<radius && abs(sin(a*6.))*r<.041){
      best=t;
      color=bronze(.44+.34*abs(cos(a))+.15*sin(r*28.));
    }
    return;
  }
  best=t;
  float tick=pow(abs(cos(a*divisions)),24.);
  float edge=smoothstep(.68,.94,abs(r-radius)/width);
  float braid=pow(abs(cos(a*16.+sin((r-radius)*55.)*1.7)),12.);
  float relief=.42+.20*sin(a*3.+.6)+.18*cos((r-radius)*65.);
  color=bronze(relief+edge*.26+tick*.20+braid*.13);
  if(style==1.) color=mix(color,JADE,.27+.22*sin(r*140.));
}
void face(vec3 eye,vec3 ray,float index,inout float best,inout vec3 color){
  float a=index*.46;
  eye-=vec3(index*.60,-abs(index)*.14,-abs(index)*.36);
  eye.xy=spin(a)*eye.xy; ray.xy=spin(a)*ray.xy;
  eye.xz=spin(a+sin(time*.55)*.11)*eye.xz;
  ray.xz=spin(a+sin(time*.55)*.11)*ray.xz;
  if(abs(ray.z)<.001) return;
  float t=-eye.z/ray.z;
  vec2 q=(eye+ray*t).xy, p=abs(q);
  if(t<=0. || t>=best || p.x>.46 || p.y>.76) return;
  best=t;
  float frame=1.-smoothstep(.004,.016,abs(min(.41-p.x,.70-p.y)));
  float diamond=abs(p.x+p.y*.67-.29);
  float knot=abs(length(vec2(abs(p.x-.117),p.y*.87))-.152);
  float ornament=1.-smoothstep(.006,.016,min(knot,diamond));
  float rays=pow(abs(cos(atan(q.y,q.x)*8.)),22.)*smoothstep(.19,.25,length(q))*(1.-smoothstep(.36,.44,length(q)));
  float grain=noise(vec3(q*85.,index));
  color=mix(vec3(.027,.103,.090)+grain*.035,bronze(.75+.22*grain),max(max(frame,ornament),rays*.7));
}
void main(){
  vec2 uv=(2.*gl_FragCoord.xy-size)/min(size.x,size.y);
  vec3 eye=vec3(0.,0.,5.3), ray=normalize(vec3(uv,-2.83));
  eye.yz=spin(orbit.y)*eye.yz; ray.yz=spin(orbit.y)*ray.yz;
  eye.xz=spin(orbit.x)*eye.xz; ray.xz=spin(orbit.x)*ray.xz;
  float haze=exp(-dot(uv,uv)*2.1);
  vec2 coord=uv*145.;
  float starSeed=hash(vec3(floor(coord),2.));
  float star=step(.989,starSeed)*(1.-smoothstep(.07,.38,length(fract(coord)-.5)));
  vec3 color=mix(vec3(.032,.141,.132),vec3(.54,.75,.64),star);
  float alpha=max(haze*.58,star*.85), best=100.;
  if(kind==2.){
    for(int j=-1;j<=1;j++) face(eye,ray,float(j),best,color);
  } else {
    for(int j=0;j<2;j++){
      if(j==1 && kind!=4.) break;
      vec3 center=kind==4.?vec3(float(j)*1.11-.55,float(j)*.25-.08,float(j)*.4):vec3(0.);
      float radius=kind==0.?1.22:kind==1.?.91:kind==4.?.69:.58;
      float t=sphere(eye,ray,center,radius);
      if(t<best && t>0.){
        best=t;
        vec3 n=(eye+ray*t-center)/radius;
        vec3 q=n; q.xz=spin(time*.13)*q.xz;
        float grain=noise(q*5.)*.56+noise(q*14.)*.31+noise(q*42.)*.13;
        vec3 light=normalize(vec3(-.57,.62,.65));
        if(kind==0. && phase>=0.){
          light=phase==0.?vec3(0,0,-1):phase==1.?vec3(1,0,0):phase==2.?vec3(0,0,1):vec3(-1,0,0);
          light.yz=spin(orbit.y)*light.yz; light.xz=spin(orbit.x)*light.xz;
        }
        float diffuse=max(dot(n,light),0.);
        float rim=pow(1.-max(dot(n,-ray),0.),3.);
        vec3 surface=mix(vec3(.071,.205,.164),vec3(.65,.80,.61),grain);
        if(kind==0.) surface=mix(vec3(.14,.17,.16),vec3(.92,.91,.80),smoothstep(.13,.84,grain));
        if(kind==1.) surface=bronze(.28+.42*grain+.22*sin(q.y*56.+grain*8.));
        if(kind==4. && j==1) surface=mix(surface,BRASS,.46);
        color=surface*(.14+diffuse*.97)+JADE*rim*.14;
      }
    }
    if(kind!=0.){
      band(eye,ray,.48,.34,1.54,kind==1.?.24:.075,0.,best,color);
      band(eye,ray,.90,-.64,1.39,.063,1.,best,color);
      if(kind>=3.) band(eye,ray,1.26,.88,1.64,.057,0.,best,color);
      if(kind==5.){
        band(eye,ray,.48,.34,1.85,.046,2.,best,color);
        band(eye,ray,.48,.34,1.21,.032,1.,best,color);
      }
    }
  }
  if(best<100.) alpha=1.;
  gl_FragColor=vec4(color,alpha);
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
  const uniforms = Object.fromEntries(["size","orbit","time","kind","phase","divisions"].map(name => [name,gl.getUniformLocation(program,name)]));
  gl.uniform1f(uniforms.divisions, 12);
  gl.uniform1f(uniforms.kind, {moon:0,horary:1,tarot:2,zodiac:3,"birth-chart":3,compatibility:4,sky:5}[kind] ?? 1);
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
    setSigns(signs) {gl.uniform1f(uniforms.divisions, signs.length || 12); schedule();},
    setPhase(next) {phase = next; schedule();},
    setLabels(next) {
      labels = next;
      canvas.setAttribute("aria-label", labels.label);
      reset.textContent = labels.resetLabel;
      pause.textContent = paused ? labels.resumeLabel : labels.pauseLabel;
    },
  };
}
