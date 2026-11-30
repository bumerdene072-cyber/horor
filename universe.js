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
uniform float sceneTime;
uniform float arrival;
uniform float objectMode;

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
  return vec3(.018,.024,.046) + nebula*vec3(.071,.054,.108)
       + star*vec3(.9,.85,.72) + distant*vec3(.33,.42,.63);
}
void main() {
  vec2 uv = (gl_FragCoord.xy - resolution*.5)/resolution.y;
  vec3 color = sky(uv);
  float width = resolution.x/resolution.y;
  vec2 center = vec2(width > .92 ? width*.22 : 0.0, width > .92 ? .05 : .22);
  vec3 origin = vec3(0,0,3.5 + arrival*.6);
  vec3 ray = normalize(vec3((uv-center)*zoom,-1.5));
  float b = dot(origin,ray);
  float hit = b*b - dot(origin,origin) + 1.0;
  float sphereDistance = hit > 0.0 ? -b-sqrt(hit) : 50.0;
  vec3 normal = normalize(origin + ray*sphereDistance);
  vec3 light = normalize(vec3(-.65,.50,.52));
  bool ringed = objectMode > .5 && objectMode < 1.5;
  bool solar = objectMode > 1.5;
  float limb = length((uv-center)*zoom);
  if (solar) color += exp(-limb*6.0)*vec3(.95,.38,.10);
  if (hit > 0.0) {
    float diffuse = max(0.0,dot(normal,light));
    vec2 p = vec2(atan(normal.z,normal.x)+turn.x+sceneTime*.023,asin(normal.y)+turn.y);
    float relief = noise(p*5.0)+.42*noise(p*21.0)+.17*noise(p*78.0);
    float crater = 1.0 - .30*smoothstep(.58,.82,noise(p*13.0));
    vec3 base = vec3(.72,.73,.77)*(.44+relief*.45)*crater;
    if (ringed) {
      float bands = sin(p.y*31.0+noise(p*4.0)*2.0);
      base = mix(vec3(.43,.31,.21),vec3(.86,.73,.53),.59+.24*bands);
    }
    color = base*(.07+pow(diffuse,.78)*1.21);
    if (solar) {
      float granulation = noise(p*24.0)*.52 + noise(p*74.0)*.25;
      color = mix(vec3(.76,.23,.06),vec3(1.0,.88,.54),granulation+.11)
           * (.68 + .32*max(0.0,normal.z));
    }
  }
  if (ringed) {
    vec3 axis = normalize(vec3(.10,.92,.41));
    float travel = -dot(origin,axis)/dot(ray,axis);
    vec3 ringPoint = origin + ray*travel;
    float ring = length(ringPoint);
    if (travel > 0.0 && travel < sphereDistance && ring > 1.21 && ring < 1.89) {
      float gap = smoothstep(.011,.025,abs(ring - 1.61));
      float dust = .67 + .25*sin(ring*124.0) + .08*sin(ring*391.0);
      color = mix(color,vec3(.68,.59,.45)*dust,gap*.9);
    }
  }
  gl_FragColor = vec4(mix(color,sky(uv),arrival*.88),1);
}
`;

export function startUniverse(canvas, { stops, zoomIn, zoomOut, reset, ready, fallback }) {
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
    const uniforms = Object.fromEntries(["resolution", "turn", "zoom", "sceneTime", "arrival", "objectMode"]
      .map((name) => [name, gl.getUniformLocation(program, name)]));
    const startView = { azimuth: 0, elevation: 0, zoom: 1 };
    const target = { ...startView };
    const view = { ...startView };
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = true, pointer, frame = 0, mode = 0, travel, lastFrame = 0;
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
      const settling = Object.keys(view).some((key) => Math.abs(target[key]-view[key]) > .003);
      if (lastFrame && !motion.matches && (settling || travel) && delta > 24 && delta < 120) {
        if (++slowFrames >= 6) { budget = Math.max(180000, budget*.75); slowFrames = 0; }
      }
      lastFrame = timestamp;
      let arrival = 0;
      if (travel) {
        travel.started ??= timestamp;
        const progress = motion.matches ? 1 : Math.min(1, (timestamp-travel.started)/620);
        if (progress >= .5) mode = travel.destination;
        arrival = Math.sin(progress*Math.PI);
        if (progress >= 1) { travel = null; arrival = 0; }
      }
      const fraction = motion.matches ? 1 : 1-Math.exp(-Math.min(delta,65)/72);
      for (const key of Object.keys(view)) {
        const distance = target[key]-view[key];
        view[key] += Math.abs(distance) <= .003 ? distance : distance*fraction;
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
      gl.uniform1f(uniforms.sceneTime, mode*22);
      gl.uniform1f(uniforms.arrival, arrival);
      gl.uniform1f(uniforms.objectMode, mode);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (travel || (!motion.matches && settling)) schedule();
      else lastFrame = 0;
    }
    new ResizeObserver(schedule).observe(canvas);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      lastFrame = 0;
      schedule();
    }).observe(canvas);
    document.addEventListener("visibilitychange", () => { lastFrame = 0; schedule(); });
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
    const keys = { ArrowLeft:[-.16,0], ArrowRight:[.16,0], ArrowUp:[0,-.16], ArrowDown:[0,.16],
                   a:[-.16,0], d:[.16,0], w:[0,-.16], s:[0,.16] };
    canvas.addEventListener("keydown", (event) => {
      if (!Object.hasOwn(keys,event.key)) return;
      event.preventDefault();
      rotate(...keys[event.key]);
    });
    stops.forEach((button,destination) => button.addEventListener("click", () => {
      if (destination === (travel?.destination ?? mode)) return;
      stops.forEach((stop,index) => stop.setAttribute("aria-pressed",index===destination));
      Object.assign(target,startView);
      travel = { destination };
      schedule();
    }));
    function adjustZoom(delta) {
      target.zoom = Math.max(.69,Math.min(1.7,target.zoom+delta));
      schedule();
    }
    zoomIn.addEventListener("click", () => adjustZoom(-.15));
    zoomOut.addEventListener("click", () => adjustZoom(.15));
    reset.addEventListener("click", () => { Object.assign(target,startView); schedule(); });
    ready();
    schedule();
  } catch { fallback(); }
}
