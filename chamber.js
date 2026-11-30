
const palettes = {
  zodiac:["#dec494","#b27733"], moon:["#c5d7ff","#6681be"], horary:["#a8f1cb","#348b73"],
  "birth-chart":["#efd4a6","#ae703c"], compatibility:["#eed2f6","#8761b1"], tarot:["#e4c4ff","#8b58bd"],
};
const tau=2*Math.PI;
const radians=n=>n*Math.PI/180;
const circle=(radius,angle,y=0)=>[radius*Math.cos(angle),y,radius*Math.sin(angle)];

export function chamber(host,{kind,label,drag,resetLabel,charts=[],signs=[],phase=null}) {
  const root=document.createElement("figure");
  root.className="chamber-visual";
  root.dataset.kind=kind;
  const canvas=document.createElement("canvas");
  canvas.tabIndex=0;
  canvas.setAttribute("aria-label",label+" · "+drag);
  const context=canvas.getContext("2d",{alpha:false});
  if (!context) return;
  const caption=document.createElement("figcaption");
  const instructions=document.createElement("span");
  instructions.textContent=drag;
  const reset=document.createElement("button");
  reset.type="button";
  reset.textContent=resetLabel;
  caption.append(instructions,reset);
  root.append(canvas,caption);
  host.prepend(root);
  const [gold,accent]=palettes[kind] || palettes.zodiac;
  const lowMotion=matchMedia("(prefers-reduced-motion: reduce)");
  const start={yaw:.36,pitch:.57};
  const view={...start}, goal={...start};
  let frame=0,pointer;
  function schedule() {
    if (!frame && root.isConnected && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function rotate(x,y) {
    goal.yaw+=x;
    goal.pitch=Math.max(.12,Math.min(1.32,goal.pitch+y));
    schedule();
  }
  function draw() {
    frame=0;
    if (!root.isConnected || document.hidden) return;
    const fraction=lowMotion.matches ? 1 : .24;
    for(const key of Object.keys(view)) {
      const d=goal[key]-view[key];
      view[key]+=Math.abs(d)<.002 ? d : d*fraction;
    }
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if (!w || !h) return;
    const scale=Math.min(devicePixelRatio||1,Math.sqrt(520000/(w*h)),1.5);
    const pw=Math.max(1,Math.round(w*scale)), ph=Math.max(1,Math.round(h*scale));
    if (canvas.width!==pw || canvas.height!==ph) { canvas.width=pw;canvas.height=ph; }
    context.setTransform(pw/w,0,0,ph/h,0,0);
    const focal=Math.min(w,h);
    const sky=context.createRadialGradient(w*.53,h*.43,0,w*.53,h*.43,Math.max(w*.58,h*.74));
    sky.addColorStop(0,"#262039");
    sky.addColorStop(.6,"#100e1d");
    sky.addColorStop(1,"#080711");
    context.fillStyle=sky;
    context.fillRect(0,0,w,h);
    for(let i=0;i<135;i++) {
      const x=((i*983+37)%997)/997*w,y=((i*613+83)%991)/991*h;
      context.fillStyle=i%9===0 ? "#f3dbb696" : "#b5b7d944";
      context.fillRect(x,y,i%9===0 ? 1.7 : .9,i%9===0 ? 1.7 : .9);
    }
    const cy=Math.cos(view.yaw), sy=Math.sin(view.yaw), cp=Math.cos(view.pitch), sp=Math.sin(view.pitch);
    const elements=[];
    function project([x,y,z]) {
      const xx=x*cy-z*sy,zz=x*sy+z*cy;
      const yy=y*cp-zz*sp, depth=y*sp+zz*cp;
      const k=focal/(5.6-depth);
      return {x:w*.5+xx*k,y:h*.5-yy*k,z:depth,k};
    }
    function segment(a,b,color,width=1) {
      const p=project(a),q=project(b);
      elements.push({z:(p.z+q.z)/2,paint(){
        context.strokeStyle=color;context.lineWidth=width;
        context.beginPath();context.moveTo(p.x,p.y);context.lineTo(q.x,q.y);context.stroke();
      }});
    }
    function orb(point,r,color,lighting=null) {
      const p=project(point),size=p.k*r;
      elements.push({z:p.z,paint(){
        const gradient=context.createRadialGradient(p.x-size*.29,p.y-size*.34,size*.03,p.x,p.y,size);
        gradient.addColorStop(0,color);
        gradient.addColorStop(.66,lighting===null ? color+"aa" : accent);
        gradient.addColorStop(1,"#141222");
        context.fillStyle=gradient;
        context.beginPath();context.arc(p.x,p.y,size,0,tau);context.fill();
        if(lighting!==null) {
          context.save();context.clip();
          context.fillStyle="#080a15";
          context.globalAlpha=.93;
          if(lighting===0)context.fillRect(p.x-size,p.y-size,size*2,size*2);
          if(lighting===1 || lighting===3) {
            context.fillRect(lighting===1 ? p.x-size : p.x,p.y-size,size,size*2);
          }
          context.restore();
        }
      }});
    }
    function text(point,label,color) {
      const p=project(point);
      elements.push({z:p.z+.015,paint(){
        context.fillStyle=color;context.font="600 "+Math.max(11,Math.min(16,p.k*.20))+"px system-ui";
        context.textAlign="center";context.textBaseline="middle";
        context.fillText(label,p.x,p.y);
      }});
    }
    function ring(radius,y,color,tilt=0) {
      const point=a=>[radius*Math.cos(a),y+Math.sin(a)*tilt,radius*Math.sin(a)];
      for(let i=0;i<72;i++)segment(point(tau*i/72),point(tau*(i+1)/72),color);
    }
    function card(center,angle) {
      const [x,y,z]=center,c=Math.cos(angle),s=Math.sin(angle);
      const points=[[-.36,-.58],[.36,-.58],[.36,.58],[-.36,.58]]
        .map(([a,b])=>project([x+a*c-b*s,y+a*s+b*c,z+a*.23]));
      const middle=project(center);
      elements.push({z:middle.z,paint(){
        const fill=context.createLinearGradient(points[0].x,points[0].y,points[2].x,points[2].y);
        fill.addColorStop(0,"#1d1334");fill.addColorStop(1,"#55387a");
        context.fillStyle=fill;context.strokeStyle=gold;context.lineWidth=1.3;
        context.beginPath();points.forEach(({x,y},i)=>i ? context.lineTo(x,y) : context.moveTo(x,y));context.closePath();
        context.fill();context.stroke();
        context.fillStyle=gold;context.font="24px Georgia";context.textAlign="center";context.textBaseline="middle";
        context.fillText("✦",middle.x,middle.y);
      }});
    }
    if(kind==="tarot") {
      ring(2.2,-.79,gold+"55");
      for(let i=0;i<7;i++) card([(i-3)*.48,.12-Math.abs(i-3)*.10,.58-Math.abs(i-3)*.26],(i-3)*-.15);
    } else if(kind==="moon") {
      orb([0,.14,0],1.28,"#e3eaff",phase);
      ring(1.88,-.21,gold+"69",.42);
      ring(2.24,-.32,accent+"6b",-.28);
    } else {
      const rings=charts.length ? charts : [null];
      for(const [index,chart] of rings.entries()) {
        const height=rings.length>1 ? (index-.5)*.89 : 0;
        const hue=index===1 ? "#c2a7ff" : gold;
        ring(2.03,height,hue+"aa");
        ring(1.74,height,hue+"60");
        for(let i=0;i<12;i++) {
          const angle=radians(chart?.houses?.[i] ?? i*30);
          segment(circle(1.25,angle,height),circle(2.03,angle,height),hue+"70");
          if(signs[i])text(circle(1.86,angle+radians(15),height),signs[i].symbol,hue);
        }
        for(const p of chart?.planets || []) {
          if(!Number.isFinite(p.longitude)) continue;
          const pos=circle(1.53,radians(p.longitude),height);
          orb(pos,.065,hue);
          text([pos[0],pos[1]+.22,pos[2]],p.symbol || p.body.slice(0,2),hue);
        }
      }
      if(!charts.length && !signs.length) {
        ring(1.37,0,accent+"ad",1.02);
        ring(1.24,0,gold+"80",-.98);
        orb([0,0,0],.35,gold);
      }
    }
    elements.sort((a,b)=>a.z-b.z).forEach(el=>el.paint());
    if(Object.keys(view).some(key=>Math.abs(view[key]-goal[key])>.001)) schedule();
  }
  let observer=new ResizeObserver(()=> {
    if(!root.isConnected) {observer.disconnect();return;}
    schedule();
  });
  observer.observe(canvas);
  canvas.addEventListener("pointerdown",event=>{
    if(!event.isPrimary || event.button!==0)return;
    pointer=[event.clientX,event.clientY];
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove",event=>{
    if(!pointer || !event.isPrimary)return;
    rotate((event.clientX-pointer[0])*.012,(pointer[1]-event.clientY)*.009);
    pointer=[event.clientX,event.clientY];
  });
  canvas.addEventListener("lostpointercapture",()=>{pointer=null;});
  const keys={ArrowLeft:[-.14,0],ArrowRight:[.14,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]};
  canvas.addEventListener("keydown",event=>{
    if(!Object.hasOwn(keys,event.key))return;
    event.preventDefault();
    rotate(...keys[event.key]);
  });
  reset.addEventListener("click",()=>{Object.assign(goal,start);schedule();});
  schedule();
  return {
    setPhase(next) {phase=next;schedule();},
    setSigns(next) {signs=next;schedule();},
    destroy() {observer.disconnect();cancelAnimationFrame(frame);root.remove();},
  };
}

export function cinematicStage(hero, stage, { openLabel, closeLabel }) {
  const backdrop=document.createElement("div");
  backdrop.className="cinema-backdrop";
  backdrop.setAttribute("aria-hidden","true");
  hero.prepend(backdrop);
  const content=hero.querySelector(".chamber-heading");
  if (!stage || !content) return;
  const toggle=document.createElement("button");
  toggle.type="button";
  toggle.className="cinema-inspect";
  toggle.textContent=openLabel;
  toggle.setAttribute("aria-expanded","false");
  content.append(toggle);
  const exit=document.createElement("button");
  exit.type="button";
  exit.className="cinema-close";
  exit.textContent=closeLabel;
  stage.append(exit);
  stage.hidden=true;
  function inspect(open) {
    hero.classList.toggle("is-inspecting",open);
    toggle.setAttribute("aria-expanded",String(open));
    stage.hidden=!open;
    content.hidden=open;
    if(open) stage.querySelector("canvas")?.focus({preventScroll:true});
    else toggle.focus({preventScroll:true});
  }
  toggle.addEventListener("click",()=>inspect(true));
  exit.addEventListener("click",()=>inspect(false));
  hero.addEventListener("keydown",event=>{
    if(event.key==="Escape" && !stage.hidden)inspect(false);
  });
}
