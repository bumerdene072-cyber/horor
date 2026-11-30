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
uniform float time;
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
  vec2 field = uv * 115.0 + turn * 14.0;
  vec2 cell = floor(field), point = fract(field) - .5;
  float star = step(.935,hash(cell)) * exp(-dot(point,point)*95.0);
  float nebula = noise(uv*2.3+turn*.12) * noise(uv*4.3);
  return vec3(.025,.034,.067) + nebula*vec3(.075,.062,.117) + star*vec3(.9,.85,.72);
}
void main() {
  vec2 uv = (gl_FragCoord.xy - resolution*.5)/resolution.y;
  vec3 color = sky(uv);
  float width = resolution.x/resolution.y;
  vec2 center = vec2(width > .92 ? width*.23 : 0.0, width > .92 ? .01 : .17);
  vec3 origin = vec3(0,0,3.5);
  vec3 ray = normalize(vec3((uv-center)*zoom,-1.5));
  float b = dot(origin,ray);
  float hit = b*b - dot(origin,origin) + 1.0;
  float sphereDistance = hit > 0.0 ? -b-sqrt(hit) : 50.0;
  vec3 normal = normalize(origin + ray*sphereDistance);
  vec3 light = normalize(vec3(-.55,.44,.65));
  if (hit > 0.0) {
    float diffuse = max(0.0,dot(normal,light));
    vec2 p = vec2(atan(normal.z,normal.x)+turn.x+time*.023,asin(normal.y)+turn.y);
    float relief = noise(p*5.0)+.42*noise(p*21.0)+.17*noise(p*78.0);
    float crater = 1.0 - .30*smoothstep(.58,.82,noise(p*13.0));
    vec3 base = vec3(.72,.73,.77)*(.44+relief*.45)*crater;
    if (objectMode > .5) {
      float bands = sin(p.y*31.0+noise(p*4.0)*2.0);
      base = mix(vec3(.43,.31,.21),vec3(.86,.73,.53),.59+.24*bands);
    }
    color = base*(.055+pow(diffuse,.77)*1.20);
  }
  if (objectMode > .5) {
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
  gl_FragColor = vec4(color,1);
}
`;

export function startUniverse(canvas, toggle, zoomIn, zoomOut, fallback) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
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
    const uniforms = Object.fromEntries(["resolution", "turn", "zoom", "time", "objectMode"]
      .map((name) => [name, gl.getUniformLocation(program, name)]));
    let azimuth = 0, elevation = 0, zoom = 1, mode = 0, pointer, frame = 0;
    let visible = true;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    function render(timestamp) {
      frame = 0;
      const scale = Math.min(devicePixelRatio || 1, canvas.clientWidth < 640 ? 1 : 1.35);
      const width = Math.max(1, Math.floor(canvas.clientWidth * scale));
      const height = Math.max(1, Math.floor(canvas.clientHeight * scale));
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      gl.viewport(0, 0, width, height);
      gl.uniform2f(uniforms.resolution, width, height);
      gl.uniform2f(uniforms.turn, azimuth, elevation);
      gl.uniform1f(uniforms.zoom, zoom);
      gl.uniform1f(uniforms.time, motion.matches ? 0 : timestamp / 1000);
      gl.uniform1f(uniforms.objectMode, mode);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!motion.matches && visible && !document.hidden) schedule();
    }
    function schedule() {
      if (!frame && visible && !document.hidden && !gl.isContextLost()) frame = requestAnimationFrame(render);
    }
    new ResizeObserver(schedule).observe(canvas);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(canvas);
    document.addEventListener("visibilitychange", schedule);
    motion.addEventListener("change", schedule);
    canvas.addEventListener("webglcontextlost", () => { cancelAnimationFrame(frame); frame = 0; fallback(); });
    canvas.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary) return;
      pointer = [event.clientX, event.clientY];
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (!pointer || !event.isPrimary) return;
      azimuth += (event.clientX - pointer[0]) * .013;
      elevation = Math.max(-1.5, Math.min(1.5, elevation + (event.clientY - pointer[1]) * .013));
      pointer = [event.clientX, event.clientY];
      schedule();
    });
    canvas.addEventListener("lostpointercapture", () => { pointer = null; });
    canvas.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      if (event.key === "ArrowLeft") azimuth -= .16;
      if (event.key === "ArrowRight") azimuth += .16;
      if (event.key === "ArrowUp") elevation = Math.max(-1.5, elevation-.16);
      if (event.key === "ArrowDown") elevation = Math.min(1.5, elevation+.16);
      schedule();
    });
    toggle.addEventListener("click", () => { mode = 1 - mode; toggle.setAttribute("aria-pressed", Boolean(mode)); schedule(); });
    zoomIn.addEventListener("click", () => { zoom = Math.max(.69, zoom - .14); schedule(); });
    zoomOut.addEventListener("click", () => { zoom = Math.min(1.7, zoom + .14); schedule(); });
    schedule();
  } catch { fallback(); }
}
