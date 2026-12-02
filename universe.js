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
uniform vec4 beacon;
uniform vec2 flight;
uniform float clock;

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
  vec3 clouds = mix(vec3(.053,.17,.14),vec3(.26,.18,.092),noise(uv*3.5));
  return vec3(.009,.022,.020) + clouds*band*dust*.57 + nebula*vec3(.054,.091,.067)
       + star*vec3(.89,.79,.67) + distant*vec3(.39,.63,.53);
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
void brassRing(vec3 origin,vec3 ray,vec3 axis,float radius,float width,inout float depth,inout vec3 color) {
  float denominator=dot(ray,axis);
  if (abs(denominator)<.001) return;
  float distance=-dot(origin,axis)/denominator;
  if (distance<=0.0 || distance>=depth) return;
  vec3 point=origin+ray*distance;
  float radial=length(point);
  float offset=(radial-radius)/width;
  if (abs(offset)>1.0) return;
  vec3 normal=normalize(point/radial*offset+axis*sqrt(max(0.0,1.0-offset*offset)));
  vec3 tangent=normalize(cross(axis,vec3(0.0,0.0,1.0)));
  float angle=atan(dot(point,cross(axis,tangent)),dot(point,tangent));
  float tick=smoothstep(.83,.97,cos(angle*48.0))*step(abs(offset),.62);
  vec3 light=normalize(vec3(-.35,.68,.63));
  float sheen=pow(max(0.0,dot(normal,normalize(light-ray))),20.0);
  color=vec3(.29,.16,.07)+vec3(.88,.64,.31)*(.64*sheen+.45*abs(dot(normal,light)));
  color=mix(color,vec3(.28,.17,.10),tick*.65);
  depth=distance;
}
void armillary(vec3 ray,inout float depth,inout vec3 color) {
  vec3 center=vec3(-6.0,.65,-5.0);
  vec3 origin=eye-center;
  float along=dot(origin,ray);
  if (along>=0.0 || along*along-dot(origin,origin)+3.1<0.0) return;
  body(center,.32,2.0,ray,depth,color);
  brassRing(origin,ray,normalize(vec3(.42,.88,.21)),1.52,.067,depth,color);
  brassRing(origin,ray,normalize(vec3(.86,.22,.47)),1.29,.052,depth,color);
  brassRing(origin,ray,normalize(vec3(-.24,.47,.85)),1.10,.045,depth,color);
  brassRing(origin,ray,normalize(vec3(.21,.10,.98)),1.65,.026,depth,color);
}
void crystal(vec3 ray,inout float depth,inout vec3 color) {
  vec3 origin=(eye-vec3(5.7,.5,-7.0))/vec3(.82,1.65,.82);
  vec3 direction=ray/vec3(.82,1.65,.82);
  float nearPlane=.001, farPlane=depth;
  vec3 face=vec3(0.0);
  for (int i=0;i<8;i++) {
    float index=float(i);
    vec3 side=2.0*vec3(mod(index,2.0),mod(floor(index/2.0),2.0),floor(index/4.0))-1.0;
    float slope=dot(side,direction);
    float bound=1.0-dot(side,origin);
    if (abs(slope)<.001) {
      if (bound<0.0) return;
    } else {
      float hit=bound/slope;
      if (slope<0.0 && hit>nearPlane) { nearPlane=hit; face=side; }
      if (slope>0.0) farPlane=min(farPlane,hit);
    }
  }
  if (nearPlane>=farPlane || dot(face,face)<.1) return;
  vec3 point=origin+direction*nearPlane;
  vec3 normal=normalize(face/vec3(.82,1.65,.82));
  float edge=1.0-smoothstep(.015,.075,min(abs(point.x),min(abs(point.y),abs(point.z))));
  float diffuse=max(0.0,dot(normal,normalize(vec3(-.4,.7,.62))));
  float rim=pow(1.0-max(0.0,dot(normal,-ray)),2.5);
  float inlay=pow(max(0.0,1.0-abs(point.y)*3.8),3.0);
  color=vec3(.034,.12,.10)+diffuse*vec3(.31,.58,.46)+rim*vec3(.18,.36,.24)
      +edge*vec3(.66,.83,.66)+inlay*vec3(.29,.17,.09);
  depth=nearPlane;
}
void checkpoint(vec3 ray,inout float depth,inout vec3 color) {
  vec3 shift=eye-beacon.xyz;
  if (beacon.w<.5 || abs(ray.z)<.001) return;
  float travel=-shift.z/ray.z;
  if (travel<0.0 || travel>depth) return;
  vec2 point=(shift+ray*travel).xy;
  float radius=length(point);
  float ripple=sin(clock*4.0-atan(point.y,point.x)*5.0)*.018;
  float ring=exp(-abs(radius-1.0-ripple)*31.0);
  float halo=exp(-abs(radius-1.0)*7.0)*.28;
  color+=vec3(.27,.99,.72)*(ring*.9+halo);
  if (abs(radius-1.0)<.045) depth=travel;
}
float silhouette(vec2 q,vec2 v) {
  return 1.0-smoothstep(.98,1.03,abs(q.x)/v.x+abs(q.y)/v.y);
}
vec3 cockpit(vec2 uv,vec3 color) {
  vec2 point=uv-vec2(0.0,-.32);
  point.x += point.y*flight.x*.56;
  float wing=silhouette(point-vec2(0.0,-.03),vec2(.135,.045));
  float fuselage=silhouette(point,vec2(.036,.087));
  float windshield=silhouette(point-vec2(0.0,.014),vec2(.018,.032));
  float glow=exp(-length((point-vec2(0,-.08))*vec2(14.0,8.0))*12.0);
  color=mix(color,vec3(.19,.24,.31)+abs(point.x)*1.9,wing);
  color=mix(color,vec3(.71,.76,.80),fuselage*.92);
  color=mix(color,vec3(.13,.81,.65),windshield*.94);
  return color+glow*vec3(.19,.97,.72)*(.7+flight.y);
}
void main() {
  vec2 uv = (gl_FragCoord.xy-resolution*.5)/resolution.y;
  float width = resolution.x/resolution.y;
  vec2 center = beacon.w>.5 ? vec2(0.0,.05) : vec2(width>.92 ? width*.185 : width*.12,width>.92 ? .06 : .22);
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
  armillary(ray,depth,color);
  crystal(ray,depth,color);
  checkpoint(ray,depth,color);
  if (beacon.w>.5) {
    vec2 surge=uv-vec2(0,.05);
    float radius=length(surge);
    float angle=atan(surge.y,surge.x);
    float streak=pow(max(0.0,sin(angle*51.0)),28.0);
    float wave=smoothstep(.4,.98,fract(radius*3.6-clock*2.0+sin(angle*29.0)));
    color+=vec3(.16,.52,.43)*streak*wave*smoothstep(.22,.54,radius)*flight.y;
    color=cockpit(uv,color);
  }
  gl_FragColor = vec4(color,1.0);
}
`;

export function startUniverse(canvas, { stops, movement, zoomIn, zoomOut, reset, missionStart, missionExit, boost, onMission, onLocation, ready, fallback }) {
  const attributes = { alpha:false, antialias:false, powerPreference:"low-power" };
  const modern = canvas.getContext("webgl2", attributes);
  const gl = modern || canvas.getContext("webgl", attributes);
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
    const vertexCode = modern ? "#version 300 es\n"+vertex.replace("attribute","in") : vertex;
    const fragmentCode = modern ? "#version 300 es\n"+fragment
      .replace("precision mediump float;","precision highp float;\nout vec4 outputColor;")
      .replace("gl_FragColor","outputColor") : fragment;
    gl.attachShader(program, shader(gl.VERTEX_SHADER, vertexCode));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragmentCode));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Shader linking failed");
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "vertex");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const uniforms = Object.fromEntries(["resolution", "turn", "zoom", "eye", "beacon", "flight", "clock"]
      .map((name) => [name, gl.getUniformLocation(program, name)]));
    const startView = { x:-4.5, y:.12, z:.65, azimuth:-.24, elevation:.09, zoom:1 };
    const destinations = [
      { ...startView, x:0,y:0,z:-.95,azimuth:0,elevation:0 },
      { ...startView, x:-3.1, y:.55, z:-8.2, azimuth:-.22, elevation:.08 },
      { ...startView, x:5.8, y:2.15, z:-19.2, azimuth:.20, elevation:.14 },
      { ...startView, x:-5.7,y:.35,z:-1.7,azimuth:-.09,elevation:.08 },
      { ...startView, x:5.4,y:.4,z:-3.6,azimuth:.09,elevation:.03 },
    ];
    const bodies = [[0,0,-4,1.57],[-4.3,1,-12,1.75],[7,3,-23,2.0],[-6,.65,-5,1.82],[5.7,.5,-7,1.5]];
    const course = [[-4.5,.12,-2.1],[-3.1,.12,-6.0],[-.5,.12,-9.15],[2.4,.12,-13.1],
      [3.6,.12,-17.5],[5.3,.12,-22.5]];
    const missionView = { ...startView, azimuth:0,elevation:0,zoom:1 };
    let stage=-1, gameTime=0, missionTime=0, boostHeld=false, bank=0, previousHud="";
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
      const active = stage>=0 && stage<course.length;
      if (active) { gameTime+=Math.min(delta,50); missionTime+=Math.min(delta,100); }
      if (moving) {
        const vectors = [...pressed.values()];
        const x = vectors.reduce((sum,entry) => sum+entry[0],0);
        const z = vectors.reduce((sum,entry) => sum+entry[1],0);
        const distance = (active && boostHeld ? 8 : 4.6)*Math.min(delta,50)/1000 / Math.max(1,Math.hypot(x,z));
        translate(x*distance,z*distance);
        bank+=(Math.max(-1,Math.min(1,x))-bank)*.16;
      }
      if (!moving) bank*=.84;
      const settling = Object.keys(view).some(key => Math.abs(target[key]-view[key])>.003);
      if (lastFrame && (settling || moving || active) && delta>24 && delta<120) {
        if (++slowFrames>=6) { budget=Math.max(180000,budget*.75); slowFrames=0; }
      }
      lastFrame = timestamp;
      const fraction = motion.matches ? 1 : 1-Math.exp(-Math.min(delta,65)/115);
      for (const key of Object.keys(view)) {
        const distance = target[key]-view[key];
        view[key] += Math.abs(distance)<=.003 ? distance : distance*fraction;
      }
      if (active) {
        let goal=course[stage];
        let distance=Math.hypot(view.x-goal[0],view.z-goal[2]);
        if (distance<1.03) {
          stage++;
          goal=course[stage];
          if (goal) distance=Math.hypot(view.x-goal[0],view.z-goal[2]);
        }
        if (goal) {
          const heading=Math.atan2(goal[0]-view.x,view.z-goal[2])-view.azimuth;
          const bearing=Math.atan2(Math.sin(heading),Math.cos(heading));
          const hud=[stage,Math.round(distance),Math.round(bearing*180/Math.PI),Math.floor(missionTime/1000)];
          if (hud.join()!==previousHud) { previousHud=hud.join(); onMission(...hud,course.length); }
        } else {
          pressed.clear();
          boostHeld=false;
          onMission(stage,0,0,Math.floor(missionTime/1000),course.length);
        }
      }
      let nearest=-1, range=4.2;
      bodies.forEach(([x,y,z], index) => {
        const distance=Math.hypot(view.x-x,view.y-y,view.z-z);
        if (distance<range) { nearest=index; range=distance; }
      });
      if (stage<0 && nearest!==location) {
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
      const beacon=course[stage];
      gl.uniform4f(uniforms.beacon,...(beacon || [0,0,0]),beacon ? 1 : 0);
      gl.uniform2f(uniforms.flight,motion.matches ? 0 : bank,boostHeld ? 1 : 0);
      gl.uniform1f(uniforms.clock,motion.matches ? 0 : gameTime/1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (moving || (!motion.matches && settling) || (beacon && !motion.matches)) schedule();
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
    window.addEventListener("blur", () => { pressed.clear(); boostHeld=false; });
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
      if (event.key==="Shift") boostHeld=true;
      if (event.key==="Escape" && stage>=0) endMission();
      if (Object.hasOwn(look,event.key)) {
        event.preventDefault();
        if (stage>=0) {
          const arrowDirection={ArrowLeft:directions.a,ArrowRight:directions.d,ArrowUp:directions.w,ArrowDown:directions.s};
          pressed.set(key,arrowDirection[event.key]);
          schedule();
        } else rotate(...look[event.key]);
      }
      if (Object.hasOwn(directions,key)) { event.preventDefault(); pressed.set(key,directions[key]); schedule(); }
    });
    canvas.addEventListener("keyup",event => { pressed.delete(event.key.toLowerCase()); if (event.key==="Shift") boostHeld=false; });
    canvas.addEventListener("blur",() => { pressed.clear(); boostHeld=false; });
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
    function startMission() {
      pressed.clear();
      boostHeld=false;
      previousHud="";
      stage=0;
      gameTime=0;
      missionTime=0;
      Object.assign(view,missionView);
      Object.assign(target,missionView);
      onLocation(-1);
      onMission(0,3,0,0,course.length);
      canvas.focus({preventScroll:true});
      schedule();
    }
    function endMission() {
      stage=-1;
      location=-2;
      pressed.clear();
      boostHeld=false;
      onMission(-1,0,0,0,course.length);
      Object.assign(target,startView);
      schedule();
    }
    missionStart.addEventListener("click",startMission);
    missionExit.addEventListener("click",endMission);
    boost.addEventListener("pointerdown",event => { boost.setPointerCapture(event.pointerId); boostHeld=true; schedule(); });
    for (const type of ["lostpointercapture","pointercancel","pointerup"]) {
      boost.addEventListener(type,() => { boostHeld=false; });
    }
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
    reset.addEventListener("click", () => { if (stage>=0) { startMission(); return; } pressed.clear(); Object.assign(target,startView); schedule(); });
    ready();
    schedule();
  } catch { fallback(); }
}
