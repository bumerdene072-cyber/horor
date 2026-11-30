// Analytic ray/sphere and ray/ring intersections create a stylized 3D scene.
const vertex = `
attribute vec2 vertex;
void main() { gl_Position = vec4(vertex, 0.0, 1.0); }
`;

const fragment = `
precision mediump float;
uniform vec2 resolution;
uniform vec2 turn;
uniform float zoom;
uniform vec3 eye;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * .1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);
}
vec3 sky(vec2 uv) {
  vec2 field = uv * 95.0 + turn * 12.0;
  vec2 cell = floor(field), point = fract(field) - .5;
  float star = step(.935,hash(cell)) * exp(-dot(point,point)*95.0);
  float nebula = noise(uv*2.3+turn*.12) * noise(uv*4.3);
  vec2 farField = uv*56.0 + turn*4.0 + 17.0;
  vec2 farPoint = fract(farField)-.5;
  float distant = step(.96,hash(floor(farField))) * exp(-dot(farPoint,farPoint)*45.0);
  float band = exp(-abs(uv.y*.85+uv.x*.42-.04)*4.8);
  float dust = noise(uv*vec2(10.0,21.0))+ .42*noise(uv*44.0);
  vec3 clouds = mix(vec3(.085,.105,.26),vec3(.34,.105,.31),noise(uv*3.5));
  return vec3(.012,.013,.032) + clouds*band*dust*.57 + nebula*vec3(.045,.04,.09)
       + star*vec3(.89,.79,.67) + distant*vec3(.35,.43,.78);
}
void body(vec3 center,float radius,float kind,vec3 ray,inout float depth,inout vec3 color) {
  vec3 origin = eye-center;
  float along = dot(origin,ray);
  float hit = along*along-dot(origin,origin)+radius*radius;
  if (hit>0.0 && along<0.0) {
    float distance = -along-sqrt(hit);
    if (distance>0.0 && distance<depth) {
      depth = distance;
      vec3 normal = normalize(origin+ray*distance);
      vec2 p = vec2(atan(normal.z,normal.x),asin(clamp(normal.y,-1.0,1.0)));
      float relief = noise(p*5.0)+.42*noise(p*21.0)+.17*noise(p*62.0);
      float diffuse = max(0.0,dot(normal,normalize(vec3(-.65,.50,.52))));
      vec3 base = mix(vec3(.28,.27,.39),vec3(.89,.82,.70),clamp(relief*.74,.0,1.0))
                *(1.0-.35*smoothstep(.57,.84,noise(p*13.0)));
      if (kind==1.0) {
        float bands = sin(p.y*31.0+noise(p*4.0)*2.0);
        base = mix(vec3(.43,.31,.21),vec3(.86,.73,.53),.59+.24*bands);
      }
      float rim = pow(1.0-max(0.0,dot(normal,-ray)),3.3);
      color = base*(.065+pow(diffuse,.71)*1.39)+rim*vec3(.14,.17,.34)*(.36+diffuse*.55);
      if (kind==2.0) color = mix(vec3(.82,.24,.04),vec3(1.0,.90,.58),.12+.55*noise(p*28.0)+.22*noise(p*65.0));
    }
  }
  if (kind==1.0) {
    vec3 axis = normalize(vec3(.10,.92,.41));
    float denominator = dot(ray,axis);
    if (abs(denominator)>.001) {
      float distance = -dot(origin,axis)/denominator;
      float ring = length(origin+ray*distance)/radius;
      if (distance>0.0 && distance<depth && ring>1.21 && ring<1.89) {
        float gap = smoothstep(.011,.025,abs(ring-1.61));
        if (gap>.15) {
          depth = distance;
          float dust = .67+.25*sin(ring*124.0)+.08*sin(ring*391.0);
          color = mix(color,vec3(.68,.59,.45)*dust,gap*.9);
        }
      }
    }
  }
}
void main() {
  vec2 uv = (gl_FragCoord.xy-resolution*.5)/resolution.y;
  float width = resolution.x/resolution.y;
  vec2 center = vec2(width>.92 ? width*.185 : width*.12,width>.92 ? .06 : .22);
  vec3 forward = vec3(sin(turn.x)*cos(turn.y),sin(turn.y),-cos(turn.x)*cos(turn.y));
  vec3 right = vec3(cos(turn.x),0.0,sin(turn.x));
  vec3 up = cross(right,forward);
  vec2 p = (uv-center)*zoom;
  vec3 ray = normalize(forward*1.67 + right*p.x + up*p.y);
  vec2 panorama = vec2(atan(ray.x,-ray.z),asin(clamp(ray.y,-1.0,1.0)));
  vec3 color = sky(panorama);
  vec3 sun = vec3(7.0,3.0,-23.0);
  float glow = max(0.0,dot(ray,normalize(sun-eye)));
  color += pow(glow,210.0)*vec3(.31,.11,.045);
  float depth = 95.0;
  body(sun,1.65,2.0,ray,depth,color);
  body(vec3(-4.3,1.0,-12.0),1.24,1.0,ray,depth,color);
  body(vec3(0.0,0.0,-4.0),1.28,0.0,ray,depth,color);
  gl_FragColor = vec4(color,1.0);
}
`;

export function startUniverse(canvas, { stops, movement, zoomIn, zoomOut, reset, onLocation, ready, fallback }) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) { fallback(); return; }
  function shader(type, source) {
    const result = gl.createShader(type);
    gl.shaderSource(result, source);
    gl.compileShader(result);
    if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) throw new Error("Shader compilation failed");
    return result;
  }
  try {
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Shader linking failed");
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "vertex");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const uniforms = Object.fromEntries(["resolution", "turn", "zoom", "eye"]
      .map((name) => [name, gl.getUniformLocation(program, name)]));
    const startView = { x:0, y:0, z:1, azimuth:0, elevation:0, zoom:1 };
    const destinations = [
      { ...startView, z:-.95 },
      { ...startView, x:-3.1, y:.55, z:-8.2, azimuth:-.22, elevation:.08 },
      { ...startView, x:5.8, y:2.15, z:-19.2, azimuth:.20, elevation:.14 },
    ];
    const bodies = [[0,0,-4,1.57],[-4.3,1,-12,1.75],[7,3,-23,2.0]];
    const pressed = new Map();
    const target = { ...startView };
    const view = { ...startView };
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = true, pointer, frame = 0, location = -1, lastFrame = 0;
    let budget = 900000, slowFrames = 0;
    function schedule() {
      if (!frame && visible && !document.hidden && !gl.isContextLost()) {
        frame = requestAnimationFrame(render);
      }
    }
    function render(timestamp) {
      frame = 0;
      if (!visible || document.hidden) return;
      const delta = lastFrame ? timestamp-lastFrame : 16.7;
      const moving = pressed.size > 0;
      if (moving) {
        const vectors = [...pressed.values()];
        const x = vectors.reduce((sum,entry) => sum+entry[0],0);
        const z = vectors.reduce((sum,entry) => sum+entry[1],0);
        const distance = 5*Math.min(delta,50)/1000 / Math.max(1,Math.hypot(x,z));
        translate(x*distance,z*distance);
      }
      const settling = Object.keys(view).some(key => Math.abs(target[key]-view[key])>.003);
      if (lastFrame && (settling || moving) && delta>24 && delta<120) {
        if (++slowFrames>=6) { budget=Math.max(180000,budget*.75); slowFrames=0; }
      }
      lastFrame = timestamp;
      const fraction = motion.matches ? 1 : 1-Math.exp(-Math.min(delta,65)/115);
      for (const key of Object.keys(view)) {
        const distance = target[key]-view[key];
        view[key] += Math.abs(distance)<=.003 ? distance : distance*fraction;
      }
      const nearest = bodies.findIndex(([x,y,z]) => Math.hypot(view.x-x,view.y-y,view.z-z)<4.2);
      if (nearest!==location) {
        location=nearest;
        onLocation(nearest);
      }
      const cssWidth = Math.max(1, canvas.clientWidth);
      const cssHeight = Math.max(1, canvas.clientHeight);
      const cap = cssWidth < 640 ? Math.min(budget, 330000) : budget;
      const scale = Math.min(devicePixelRatio || 1, 1.25, Math.sqrt(cap/(cssWidth*cssHeight)));
      const width = Math.max(1, Math.floor(cssWidth*scale));
      const height = Math.max(1, Math.floor(cssHeight*scale));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width; canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.uniform2f(uniforms.resolution, width, height);
      gl.uniform2f(uniforms.turn, view.azimuth, view.elevation);
      gl.uniform1f(uniforms.zoom, view.zoom);
      gl.uniform3f(uniforms.eye,view.x,view.y,view.z);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (moving || (!motion.matches && settling)) schedule();
      else lastFrame = 0;
    }
    new ResizeObserver(schedule).observe(canvas);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) pressed.clear();
      lastFrame = 0;
      schedule();
    }).observe(canvas);
    document.addEventListener("visibilitychange", () => { pressed.clear(); lastFrame = 0; schedule(); });
    window.addEventListener("blur", () => pressed.clear());
    motion.addEventListener("change", schedule);
    canvas.addEventListener("webglcontextlost", () => {
      cancelAnimationFrame(frame);
      frame = 0;
      fallback();
    });
    function rotate(x, y) {
      target.azimuth += x;
      target.elevation = Math.max(-1.4, Math.min(1.4, target.elevation+y));
      schedule();
    }
    canvas.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      pointer = [event.clientX, event.clientY];
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!pointer || !event.isPrimary) return;
      rotate((event.clientX-pointer[0])*.012, (event.clientY-pointer[1])*.012);
      pointer = [event.clientX, event.clientY];
    });
    canvas.addEventListener("lostpointercapture", () => { pointer = null; });
    function translate(x,z) {
      const angle = target.azimuth;
      const nextX = Math.min(18,Math.max(-15,target.x+Math.cos(angle)*x+Math.sin(angle)*z));
      const nextZ = Math.min(7,Math.max(-34,target.z+Math.sin(angle)*x-Math.cos(angle)*z));
      if (bodies.some(([bx,by,bz,r]) => Math.hypot(nextX-bx,target.y-by,nextZ-bz)<r)) return;
      target.x=nextX;
      target.z=nextZ;
    }
    const look = {ArrowLeft:[-.16,0],ArrowRight:[.16,0],ArrowUp:[0,.16],ArrowDown:[0,-.16]};
    const directions = {a:[-1,0],d:[1,0],w:[0,1],s:[0,-1]};
    canvas.addEventListener("keydown",event => {
      const key=event.key.toLowerCase();
      if (Object.hasOwn(look,event.key)) { event.preventDefault(); rotate(...look[event.key]); }
      if (Object.hasOwn(directions,key)) { event.preventDefault(); pressed.set(key,directions[key]); schedule(); }
    });
    canvas.addEventListener("keyup",event => pressed.delete(event.key.toLowerCase()));
    canvas.addEventListener("blur",() => pressed.clear());
    movement.forEach((button,index) => {
      const direction=Object.values(directions)[index];
      button.addEventListener("pointerdown",event => {
        button.setPointerCapture(event.pointerId);
        pressed.set(button,direction);
        schedule();
      });
      for (const type of ["lostpointercapture","pointercancel","pointerup"]) {
        button.addEventListener(type,() => pressed.delete(button));
      }
      button.addEventListener("click",event => {
        if (event.detail===0) { translate(direction[0]*.55,direction[1]*.55); schedule(); }
      });
    });
    stops.forEach((button,index) => button.addEventListener("click",() => {
      pressed.clear();
      Object.assign(target,destinations[index]);
      schedule();
    }));
    function adjustZoom(delta) {
      target.zoom = Math.max(.69,Math.min(1.7,target.zoom+delta));
      schedule();
    }
    zoomIn.addEventListener("click", () => adjustZoom(-.15));
    zoomOut.addEventListener("click", () => adjustZoom(.15));
    reset.addEventListener("click", () => { pressed.clear(); Object.assign(target,startView); schedule(); });
    ready();
    schedule();
  } catch { fallback(); }
}
