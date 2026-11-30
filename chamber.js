
const palettes = {
  zodiac:["#dec494","#b27733"], moon:["#c5d7ff","#6681be"], horary:["#a8f1cb","#348b73"],
  "birth-chart":["#efd4a6","#ae703c"], compatibility:["#eed2f6","#8761b1"], tarot:["#e4c4ff","#8b58bd"],
};
const tau=2*Math.PI;
const radians=n=>n*Math.PI/180;
const circle=(radius,angle,y=0)=>[radius*Math.cos(angle),y,radius*Math.sin(angle)];

export function chamber(host,{kind,label,drag,resetLabel,charts=[],signs=[],phase=null,transparent=false,spin=false}) {
  const root=document.createElement("figure");
  root.className="chamber-visual";
  root.dataset.kind=kind;
  const canvas=document.createElement("canvas");
  canvas.tabIndex=0;
  canvas.setAttribute("aria-label",label+" · "+drag);
  const context=canvas.getContext("2d",{alpha:transparent});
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
  const artwork=kind==="tarot" ? ["https://cdn.tarostarot.com/cards/02-TheHighPriestess.webp","https://cdn.tarostarot.com/cards/10-WheelOfFortune.webp","https://cdn.tarostarot.com/cards/19-TheSun.webp","https://cdn.tarostarot.com/cards/17-TheStar.webp","https://cdn.tarostarot.com/cards/18-TheMoon.webp","https://cdn.tarostarot.com/cards/00-TheFool.webp","https://cdn.tarostarot.com/cards/21-TheWorld.webp"].map(url=>{
    const texture=new Image();
    texture.addEventListener("load",schedule,{once:true});
    texture.src=url;
    return texture;
  }) : [];
  const lowMotion=matchMedia("(prefers-reduced-motion: reduce)");
  const start={yaw:.36,pitch:.57,zoom:1};
  const view={...start}, goal={...start};
  let frame=0,pointer,visible=false,lastPaint=0;
  const visibility=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible)schedule();
  });
  visibility.observe(canvas);
  function schedule() {
    if (!frame && root.isConnected && !document.hidden) frame=requestAnimationFrame(draw);
  }
  function rotate(x,y) {
    goal.yaw+=x;
    goal.pitch=Math.max(.12,Math.min(1.32,goal.pitch+y));
    schedule();
  }
  function draw(timestamp) {
    frame=0;
    if (!root.isConnected || document.hidden || !visible) return;
    const animate=spin && !lowMotion.matches && !pointer;
    if(animate && lastPaint && timestamp-lastPaint<54) { schedule(); return; }
    lastPaint=timestamp;
    if(animate)goal.yaw+=.008;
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
    context.clearRect(0,0,w,h);
    if(!transparent) {
    context.fillStyle=sky;
    context.fillRect(0,0,w,h);
    for(let i=0;i<135;i++) {
      const x=((i*983+37)%997)/997*w,y=((i*613+83)%991)/991*h;
      context.fillStyle=i%9===0 ? "#f3dbb696" : "#b5b7d944";
      context.fillRect(x,y,i%9===0 ? 1.7 : .9,i%9===0 ? 1.7 : .9);
    }
    }
    const cy=Math.cos(view.yaw), sy=Math.sin(view.yaw), cp=Math.cos(view.pitch), sp=Math.sin(view.pitch);
    const elements=[];
    function project([x,y,z]) {
      const xx=x*cy-z*sy,zz=x*sy+z*cy;
      const yy=y*cp-zz*sp, depth=y*sp+zz*cp;
      const k=focal*view.zoom/(5.6-depth);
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
        if(kind==="moon") {
          context.save();
          context.clip();
          for(let i=0;i<67;i++) {
            const phi=i*2.399963+view.yaw;
            const u=Math.sqrt(((i*59)%71)/71)*.88;
            const radius=size*(.016+((i*43)%23)/620);
            const x=p.x+Math.cos(phi)*u*size,y=p.y+Math.sin(phi)*u*size;
            const crater=context.createRadialGradient(x-radius*.26,y-radius*.28,0,x,y,radius);
            crater.addColorStop(0,"#12172585");crater.addColorStop(.66,"#20213028");
            crater.addColorStop(.82,"#a7b3cc66");crater.addColorStop(1,"#b8c8e200");
            context.fillStyle=crater;context.fillRect(x-radius,y-radius,radius*2,radius*2);
          }
          context.restore();
        }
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
    function card(center,angle,texture) {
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
        if(texture?.complete && texture.naturalWidth>0) {
          const top=points[3], right=points[2], bottom=points[0];
          context.save();
          context.clip();
          context.transform(right.x-top.x,right.y-top.y,bottom.x-top.x,bottom.y-top.y,top.x,top.y);
          context.drawImage(texture,.025,.025,.95,.95);
          context.restore();
          return;
        }
        context.fillStyle=gold;context.font="24px Georgia";context.textAlign="center";context.textBaseline="middle";
        context.fillText("✦",middle.x,middle.y);
      }});
    }
    if(kind==="tarot") {
      ring(2.2,-.79,gold+"55");
      for(let i=0;i<7;i++) card([(i-3)*.48,.12-Math.abs(i-3)*.10,.58-Math.abs(i-3)*.26],(i-3)*-.15,artwork[i]);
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
        if(kind==="zodiac" && !charts.length) {
          ring(2.03,height+.065,"#ecd39ea0");
          ring(1.74,height+.055,"#bc986e91");
          ring(2.03,height-.055,"#8b633d83");
          orb([0,height,0],.29,"#d4adff");
        }
        for(let i=0;i<12;i++) {
          const angle=radians(chart?.houses?.[i] ?? i*30);
          segment(circle(1.25,angle,height),circle(2.03,angle,height),hue+"70");
          if(signs[i])text(circle(1.86,angle+radians(15),height),signs[i].symbol.replace(/\uFE0F/g,"")+"\uFE0E",hue);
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
    if(animate || Object.keys(view).some(key=>Math.abs(view[key]-goal[key])>.001)) schedule();
  }
  let observer=new ResizeObserver(()=> {
    if(!root.isConnected) {observer.disconnect();visibility.disconnect();return;}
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
  canvas.addEventListener("lostpointercapture",()=>{pointer=null;schedule();});
  const keys={ArrowLeft:[-.14,0],ArrowRight:[.14,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]};
  canvas.addEventListener("keydown",event=>{
    if(!Object.hasOwn(keys,event.key))return;
    event.preventDefault();
    rotate(...keys[event.key]);
  });
  reset.addEventListener("click",()=>{Object.assign(goal,start);schedule();});
  schedule();
  return {
    zoomBy(amount) {goal.zoom=Math.max(.65,Math.min(1.45,goal.zoom+amount));schedule();},
    setPhase(next) {phase=next;schedule();},
    setSigns(next) {signs=next;schedule();},
    destroy() {observer.disconnect();visibility.disconnect();cancelAnimationFrame(frame);root.remove();},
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

const researchRecords={
  moon:[
    ["Phases and illumination","Фаз ба гэрэлтэлт",
     "The Sun illuminates half the Moon. The phases describe how much of that sunlit half is visible from Earth.",
     "Нар Сарны нэг талыг гэрэлтүүлнэ. Дэлхийгээс гэрэлтсэн талын хэдий хэр нь харагдаж байгаагаар фаз өөрчлөгдөнө.",
     "NASA Science · Moon Phases","https://science.nasa.gov/moon/moon-phases/"],
    ["Calendar methodology","Хуанлийн тооцоолол",
     "The calendar lists the four principal phases in UTC. It does not predict local moonrise or visibility.",
     "Хуанли дөрвөн үндсэн фазыг UTC цагаар харуулна. Тухайн газрын сар гарах цаг, харагдах байдлыг тооцохдоо тусдаа өгөгдөл ашигладаг.",
     "Astronomy Engine · lunar phases","https://github.com/cosinekitty/astronomy"],
  ],
  zodiac:[
    ["The tropical zodiac","Тропик зодиак",
     "The signs shown here divide ecliptic longitude into twelve equal sectors that begin at the March equinox.",
     "Энд ашигласан тропик зодиак нь хаврын өдөр шөнийн тэнцлээс эхэлж, шар замын уртрагыг 30°-ын 12 тэнцүү хэсэгт хуваана.",
     "Astronomy Engine","https://github.com/cosinekitty/astronomy"],
    ["Historical interpretation","Уламжлалт тайлбар",
     "Rulerships, elements and modalities describe a historical astrological framework. The sign symbols label sectors rather than physical constellation boundaries.",
     "Захирагч гараг, махбод, төлөв нь зурхайн уламжлалт ангилал. Энд ордын тэмдэг нь огторгуйн одны ордны хилийн оронд шар замын тэнцүү хэсгийг заана.",
     "William Lilly · Christian Astrology","https://wellcomecollection.org/works/s7z7c46y"],
  ],
  horary:[
    ["Historical method","Түүхэн аргачлал",
     "William Lilly's Christian Astrology includes a section on judging questions from a chart. HORARY uses a selected set of historical rules, interpreted in an equal-house adaptation.",
     "Уильям Лиллигийн Christian Astrology бүтээлд асуултыг зурхайн зураглалаар шинжих хэсэг бий. HORARY түүхэн дүрмүүдээс сонгож, тэнцүү байшингийн хувилбарт хэрэглэдэг.",
     "Wellcome Collection · Christian Astrology (1647)","https://wellcomecollection.org/works/s7z7c46y"],
    ["Astronomical calculation","Одон орны тооцоолол",
     "Astronomy Engine computes the positions for the supplied time. The historical judgement is a separate interpretive layer.",
     "Astronomy Engine нь өгсөн цагийн гарагийн байрлалыг тооцоолно. Түүхэн зурхайн дүрэм нь эдгээр байрлал дээр хийсэн тусдаа тайлал юм.",
     "Astronomy Engine · implementation and accuracy","https://github.com/cosinekitty/astronomy"],
    ["Independent ephemeris reference","Харьцуулалтын эфемерид",
     "JPL Horizons provides observer tables with explicit coordinate and time settings. It is a reference resource, separate from the site's calculation path.",
     "JPL Horizons дээр ажиглагч, координат, цагийн тохиргоотойгоор эфемерид гаргаж болно. Сайт Astronomy Engine-ээр тооцоолж, Horizons-ийг харьцуулах эх сурвалжаар санал болгодог.",
     "NASA JPL · Horizons API","https://ssd-api.jpl.nasa.gov/doc/horizons.html"],
  ],
  tarot:[
    ["Original deck and interpretation","Анхны хөзөр ба тайлал",
     "The catalogue has 22 Major Arcana and 56 Minor Arcana. Pamela Colman Smith illustrated the 1909 deck. Waite's historical meanings are accessible in Part III.",
     "Бүртгэлд 22 их аркан, 56 бага аркан бий. 1909 оны багцын зургийг Памела Колман Смит зурсан. Уэйтийн түүхэн тайлбарыг III хэсгээс уншина уу.",
     "A. E. Waite · Pictorial Key, Part III","https://en.wikisource.org/wiki/The_Pictorial_Key_to_the_Tarot/Part_3"],
    ["Artwork provenance and rights","Зургийн гарал ба эрх",
     "Taro’s Tarot identifies these as Holly Voley’s scans of the original 1909 deck, published as public-domain artwork. Its accompanying structured data is offered under CC BY 4.0. Rights can differ for later recolourings and new editions.",
     "Taro’s Tarot эдгээрийг Холли Волейгийн сканнердсан 1909 оны анхны багцын, нийтийн өмчийн дүрслэл гэж тэмдэглэсэн. Тус эхийн өгөгдөл CC BY 4.0 нөхцөлтэй. Дараах дахин будсан болон шинэ хэвлэлийн эрх өөр байж болно.",
     "Taro’s Tarot · provenance and licensing","https://tarostarot.com/tarot-card-data"],
  ],
};
export function researchDesk(host,kind,mn) {
  if(!host || !researchRecords[kind])return;
  const title=document.createElement("h2");
  title.textContent=mn ? "Судалгааны сан" : "Research desk";
  host.append(title);
  for(const [enTitle,mnTitle,en,mongolian,source,url] of researchRecords[kind]) {
    const item=document.createElement("details");
    const heading=document.createElement("summary");
    heading.textContent=mn ? mnTitle : enTitle;
    const body=document.createElement("p");
    body.textContent=mn ? mongolian : en;
    const credit=document.createElement("a");
    credit.href=url;
    credit.textContent=source;
    item.append(heading,body,credit);
    host.append(item);
  }
}
