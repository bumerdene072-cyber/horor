/// <reference types="vite/client" />
import { Component, lazy, Suspense, useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { gsap } from "gsap";
import { destinations, worlds, type Quality, type World } from "./worlds";
import { astroTerm, planetName, signName, topics } from "./astro-mn";
import { ActionIcon, WorldIcon } from "./world-icon";
import { useSceneState } from "./scene-state";

const portals = {
  moon: { title: "Сар", description: "Сарны үе шат" },
  zodiac: { title: "Зурхайн ордууд", description: "12 ордын судалгаа" },
  tarot: { title: "Таро", description: "78 картын сан" },
  horary: { title: "Хорарын зурхай", description: "Асуултын зураглал" },
};

const Scene=lazy(()=>import("./scene"));
const signs=[..."♈♉♊♋♌♍♎♏♐♑♒♓"];
const phaseNames=["Шинэ сар","Эхний дөрөвний нэг","Тэргэл сар","Сүүлийн дөрөвний нэг"];
type Sign={id:string;symbol:string;from:number;to:number;modality:string;element:string;ruler:string};
type MoonEvent={quarter:number;utc:string};
type MoonSummary={illumination_percent:number;age_days:number;phase_longitude:number;next_new_utc:string;next_full_utc:string};
type Card={id:string;name:string;arcana:string;suit?:string;rank?:number;card_number?:number;orientation?:string};
type Chart={utc:string;ascendant:number;midheaven:number;rules?:{house:number;significator:string}[];aspects?:{a:string;b:string;aspect:string;orb:number;state?:string}[];planets:{body:string;longitude:number;house:number;retrograde:boolean}[]};
type Catalogue={cards:Card[];spreads:Record<string,[string,string][]>};
type Artwork=Record<string,string>;
type Meaning={upright:string;reversed:string;section:string;additionalUpright?:string;additionalReversed?:string;additionalSection?:string;correspondence?:string};
import type { FrameReport } from "./scene";
const tarotKey=(card:Card)=>card.arcana==="major"?"major:"+card.card_number:card.suit?.toLowerCase()+":"+card.rank;
function CardMeaning({value}:{value?:Meaning}) {
  if(!value)return null;
  return <details><summary>Уэйтийн тайлал (англи эх)</summary>
    <p><strong>Босоо:</strong> {value.upright}</p><p><strong>Урвуу:</strong> {value.reversed}</p>
    {value.additionalUpright && <p><strong>Нэмэлт босоо:</strong> {value.additionalUpright}</p>}
    {value.additionalReversed && <p><strong>Нэмэлт урвуу:</strong> {value.additionalReversed}</p>}
    {value.correspondence && <p>Golden Dawn · {value.correspondence}</p>}
    <a href="https://en.wikisource.org/wiki/The_Pictorial_Key_to_the_Tarot/Part_3">{value.section}</a>
  </details>;
}

class SceneBoundary extends Component<{children:ReactNode},{failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){
    return this.state.failed
      ? <p className="fallback">3D горим боломжгүй байна. Та ертөнц бүрийн өгөгдлийг доороос ашиглаж болно.</p>
      : this.props.children;
  }
}
async function get<T>(url:string,init?:RequestInit):Promise<T>{
  const response=await fetch(url,init);
  if(!response.ok)throw new Error("Өгөгдөл авахад алдаа гарлаа. Дахин оролдоно уу.");
  return response.json() as Promise<T>;
}
function post<T>(url:string,value:object){
  return get<T>(url,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(value)});
}
function useLoad<T>(url:string|null) {
  const [value,setValue]=useState<T>(),[error,setError]=useState(""),[attempt,retry]=useState(0);
  useEffect(()=>{
    const abort=new AbortController();
    setError("");setValue(undefined);
    if(!url)return;
    get<T>(url,{signal:abort.signal}).then(setValue).catch(e=>{if(!abort.signal.aborted)setError(e.message);});
    return ()=>abort.abort();
  },[url,attempt]);
  return {value,error,retry:()=>retry(n=>n+1)};
}
function ReadState({waiting,error,retry}:{waiting:boolean;error:string;retry:()=>void}) {
  if(error)return <p role="alert">{error} <button onClick={retry}><ActionIcon name="retry"/> Дахин оролдох</button></p>;
  return waiting ? <p role="status">Өгөгдөл ачаалж байна…</p> : null;
}
const lunarPhases=["Шинэ сар","Өсөж буй хавирган сар","Эхний дөрөвний нэг","Өсөж буй сар","Тэргэл сар","Хорогдож буй сар","Сүүлийн дөрөвний нэг","Хорогдож буй хавирган сар"];
const lunarGlyphs=["🌑","🌒","🌓","🌔","🌕","🌖","🌗","🌘"];

function LunarStatus({onOpen}:{onOpen:()=>void}) {
  const current=useLoad<MoonSummary>("/api/moon/current");
  const phase=current.value ? Math.round(current.value.phase_longitude/45)%8 : -1;
  return <aside className="lunar-status" aria-label="Одоогийн сарны үе шат">
    <h2><WorldIcon world="moon"/> Өнөөдрийн сарны үе</h2>
    <div className="lunar-data">
      <div className="lunar-emblem"><img src="/hall/portals/lunar.webp" alt="" width="111" height="114"/></div>
      <div>{current.value ? <><p>{lunarPhases[phase]}</p><strong>{current.value.illumination_percent.toFixed(1)}%</strong><p>Гэрэлтсэн хувь</p></> :
        <p>{current.error?"Өгөгдөл түр боломжгүй":"Өгөгдөл ачаалж байна…"}</p>}</div>
    </div>
    <button type="button" className="phase-strip" onClick={onOpen} aria-label="Сарны мөчлөг харах">
      {lunarGlyphs.map((glyph,i)=><span key={glyph} aria-hidden="true" className={phase===i?"current-phase":undefined}>{glyph}</span>)}
    </button>
  </aside>;
}

function MoonCalendarPreview() {
  const [month,setMonth]=useState(()=>new Date().toISOString().slice(0,7));
  const [year,number]=month.split("-").map(Number);
  const first=new Date(Date.UTC(year,number-1,1));
  const offset=(first.getUTCDay()+6)%7;
  const days=new Date(Date.UTC(year,number,0)).getUTCDate();
  const phases=useLoad<{events:MoonEvent[]}>("/api/moon?month="+encodeURIComponent(month));
  const eventDays=new Map(phases.value?.events.map(event=>[new Date(event.utc).getUTCDate(),event.quarter]));
  function move(step:number){
    setMonth(new Date(Date.UTC(year,number-1+step,1)).toISOString().slice(0,7));
  }
  return <article className="shortcut-calendar">
    <h2><WorldIcon world="moon"/> Сарны хуанли</h2>
    <div className="calendar-month">
      <button type="button" aria-label="Өмнөх сар" onClick={()=>move(-1)}>‹</button>
      <strong>{year} оны {number}-р сар</strong>
      <button type="button" aria-label="Дараагийн сар" onClick={()=>move(1)}>›</button>
    </div>
    <div className="calendar-grid" aria-label="Сарны үе шат, UTC">
      {["Да","Мя","Лх","Пү","Ба","Бя","Ня"].map(day=><b key={day}>{day}</b>)}
      {Array.from({length:offset},(_,i)=><span key={"empty"+i}/>)}
      {Array.from({length:days},(_,i)=>{
        const day=i+1,phase=eventDays.get(day);
        return <span key={day} className={phase===undefined?undefined:"calendar-phase"}
          title={phase===undefined?undefined:phaseNames[phase]}>{day}{phase!==undefined&&<span className="visually-hidden"> {phaseNames[phase]}</span>}</span>;
      })}
    </div>
    {phases.error&&<p role="status">Үе шат түр ачаалагдсангүй.</p>}
    <a href="/moon">Бүтэн хуанли <ActionIcon name="next"/></a>
  </article>;
}

function MoonResearch({onPhase}:{onPhase:(angle:number)=>void}){
  const current=useLoad<MoonSummary>("/api/moon/current");
  const [month,setMonth]=useState(new Date().toISOString().slice(0,7));
  const {value,error,retry}=useLoad<{events:MoonEvent[]}>("/api/moon?month="+encodeURIComponent(month));
  return <>
   <ReadState waiting={!current.value} error={current.error} retry={current.retry}/>
   {current.value&&<div className="record">
    <p>Гэрэлтэлт <strong>{current.value.illumination_percent.toFixed(1)}%</strong> · Сарны нас <strong>{current.value.age_days.toFixed(1)} хоног</strong></p>
    <p>Дараагийн шинэ сар <time>{current.value.next_new_utc}</time></p>
    <p>Дараагийн тэргэл сар <time>{current.value.next_full_utc}</time></p>
    <button onClick={()=>onPhase(current.value!.phase_longitude)}><ActionIcon name="up"/> Одоогийн үе шатыг 3D-ээр харах</button>
   </div>}
   <label>Хуанлийн сар (UTC)<input type="month" value={month} onChange={e=>{if(e.target.value)setMonth(e.target.value);}}/></label>
   <ReadState waiting={!value} error={error} retry={retry}/>
   {value&&<ul className="catalogue">{value.events.map(event=><li key={event.utc}><button onClick={()=>onPhase(event.quarter*90)}>{phaseNames[event.quarter]} <ActionIcon name="up"/></button><time>{event.utc}</time></li>)}</ul>}
   <a href="https://science.nasa.gov/moon/moon-phases/">NASA Science · Сарны үе шат</a></>;
}
function ZodiacResearch(){
  const {value,error,retry}=useLoad<{signs:Sign[]}>("/api/zodiac");
  const [selected,select]=useState("aries");
  const sign=value?.signs.find(item=>item.id===selected);
  return <><ReadState waiting={!value} error={error} retry={retry}/>
    <div className="signs">{value?.signs.map((item,i)=><button key={item.id} aria-pressed={item.id===selected} onClick={()=>select(item.id)}>{signs[i]} {signName(item.id)}</button>)}</div>
    {sign&&<div className="record"><h3>{sign.symbol} {signName(sign.id)}</h3><p>{sign.from}°–{sign.to}° · {astroTerm(sign.element)} · {astroTerm(sign.modality)}</p><p>Уламжлалт захирагч: {planetName(sign.ruler)}</p></div>}
    <a href="https://wellcomecollection.org/works/s7z7c46y">William Lilly · Christian Astrology</a></>;
}
function TarotResearch({prepare,choices,revealed,pick,preparing,error3d}:{
  prepare:()=>void;choices:Card[];revealed:number[];pick:(i:number)=>void;preparing:boolean;error3d:string;
}){
  const {value,error,retry}=useLoad<Catalogue>("/api/catalog");
  const {value:art}=useLoad<Artwork>("/tarot-art.json");
  const {value:meanings,error:meaningError,retry:retryMeaning}=useLoad<Record<string,Meaning>>("/tarot-waite.json");
  const [shown,setShown]=useState<Card[]>([]),[filter,setFilter]=useState(""),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
  const spreads=Object.entries(value?.spreads||{});
  function image(card:Card){
    return art?.[tarotKey(card)];
  }
  async function draw(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy)return;
    setBusy(true);setStatus("");
    try{
      const spread=new FormData(event.currentTarget).get("spread");
      const {cards}=await post<{cards:Card[]}>("/api/readings",{spread});
      setShown(cards);
    }catch(e){setStatus((e as Error).message);}finally{setBusy(false);}
  }
  return <><ReadState waiting={!value} error={error} retry={retry}/>
    <ReadState waiting={!meanings} error={meaningError} retry={retryMeaning}/>
    <section className="record" aria-label="3D карт сонгох">
      <button disabled={preparing} onClick={prepare}><WorldIcon world="tarot"/> 3D сонголт эхлүүлэх</button>
      {error3d&&<p role="alert">{error3d}</p>}
      {choices.length>0&&<p>3D орчин дахь гурван хөзрөөс сонгоно уу. Доорх товчоор мөн сонгож болно.</p>}
      {choices.map((card,index)=>revealed.includes(index)
        ? <div key={card.id}><strong>{card.name}</strong><CardMeaning value={meanings?.[tarotKey(card)]}/></div>
        : <button key={card.id} onClick={()=>pick(index)}>Карт {index+1} нээх</button>)}
    </section>
    <form onSubmit={draw}>
      <label>Дэлгэлт<select name="spread" disabled={!value}>{spreads.map(([key])=><option key={key} value={key}>{key}</option>)}</select></label>
      <button disabled={!value||busy}><WorldIcon world="tarot"/> Карт сугалах</button>
    </form>
    {status&&<p role="alert">{status}</p>}
    <div className="tarot-fan">{shown.map(card=><figure key={card.id}>
      {image(card)&&<img src={image(card)} alt={card.name} className={card.orientation==="reversed"?"reversed":""} width="300" height="527"/>}
      <figcaption>{card.name} · {card.orientation==="reversed"?"урвуу":"босоо"}</figcaption><CardMeaning value={meanings?.[tarotKey(card)]}/>
    </figure>)}</div>
    <label>78 картаас хайх<input type="search" value={filter} onChange={e=>setFilter(e.target.value)}/></label>
    <ul className="tarot-fan">{value?.cards.filter(card=>card.name.toLowerCase().includes(filter.toLowerCase())).map(card=><li key={card.id}>
      {image(card)&&<img src={image(card)} alt={card.name} loading="lazy" width="300" height="527"/>}<span>{card.name}</span><CardMeaning value={meanings?.[tarotKey(card)]}/>
    </li>)}</ul>
    <p><a href="https://doi.org/10.5281/zenodo.22917681">StarTarot v1.1.0 · CC BY 4.0 · түүхэн тайллын өгөгдөл</a><br/><a href="https://tarostarot.com/tarot-card-data">1909 RWS дүрслэл · Taro’s Tarot / Holly Voley</a> · <a href="https://en.wikisource.org/wiki/The_Pictorial_Key_to_the_Tarot/Part_3">Уэйтийн түүхэн тайлал</a></p>
    </>;
}
function HoraryResearch({onChart}:{onChart:(chart:Chart)=>void}){
  const [chart,setChart]=useState<Chart>(),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
  async function calculate(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy)return;
    const f=new FormData(event.currentTarget);
    const wall=String(f.get("local"));
    const input={local:wall.length===16?wall+":00":wall,timezone:f.get("timezone"),latitude:Number(f.get("latitude")),longitude:Number(f.get("longitude")),question:f.get("question"),category:f.get("category")};
    setBusy(true);setStatus("");setChart(undefined);
    try{const result=await post<Chart>("/api/staging/horary",input);setChart(result);onChart(result);}
    catch(e){setStatus((e as Error).message);}finally{setBusy(false);}
  }
  return <>
    <p>Astronomy Engine · тропик зодиак · тэнцүү байшин.</p>
    <form onSubmit={calculate}>
      <label>Асуулт<input name="question" required maxLength={500}/></label>
      <label>Сэдэв<select name="category">{topics.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label>Орон нутгийн огноо, цаг<input name="local" type="datetime-local" required/></label>
      <label>IANA цагийн бүс<input name="timezone" defaultValue="Asia/Ulaanbaatar" required/></label>
      <label>Өргөрөг<input name="latitude" type="number" step="any" min="-89" max="89" defaultValue="47.918" required/></label>
      <label>Уртраг<input name="longitude" type="number" step="any" min="-180" max="180" defaultValue="106.917" required/></label>
      <button disabled={busy}><ActionIcon name="chart"/> Тооцоолох</button>
    </form>
    {status&&<p role="alert">{status}</p>}
    {chart&&<section aria-label="Тооцоолсон зураглал"><p>{chart.utc} · Асцендент {chart.ascendant.toFixed(2)}° · MC {chart.midheaven.toFixed(2)}°</p><ul className="catalogue">
      {chart.planets.map(p=><li key={p.body}><strong>{planetName(p.body)}</strong>{p.longitude.toFixed(2)}° · {p.house} · {p.retrograde?"урвуу":"шулуун"}</li>)}
    </ul><h3>Уламжлалт төлөөлөгч гарагууд</h3><ul className="catalogue">{chart.rules?.map(rule=><li key={rule.house}>Байшин {rule.house} · {planetName(rule.significator)}</li>)}</ul>
    <h3>Аспект</h3><ul className="catalogue">{chart.aspects?.map(a=><li key={[a.a,a.b,a.aspect].join()}> {planetName(a.a)} – {planetName(a.b)} · {astroTerm(a.aspect)} · {a.orb.toFixed(2)}° {a.state&&astroTerm(a.state)}</li>)}</ul>
    </section>}
    <p><a className="research-action" href="/horary"><ActionIcon name="report"/> Төлбөртэй тайлан болон PDF</a></p>
    <a href="https://github.com/cosinekitty/astronomy">Astronomy Engine · аргачлал</a>
  </>;
}
function PublishedTopics({category}:{category:World}) {
  const {value}=useLoad<{topics:{slug:string;category:string;title:string;body:string;source:string;published_at:string}[]}>("/api/research");
  const list=value?.topics.filter(topic=>topic.category===category);
  if(!list?.length)return null;
  return <section><h2>Нийтэлсэн судалгаа</h2>{list.map(topic=><article className="record" key={topic.slug}>
    <h3>{topic.title}</h3><p>{topic.body}</p><p><a href={topic.source}>Эх сурвалж</a> · <time>{topic.published_at}</time></p>
  </article>)}</section>;
}

export default function App(){
  const match=matchMedia("(prefers-reduced-motion: reduce)");
  const { world, quality, selectWorld:select, syncWorld, setQuality }=useSceneState();
  const [reduced,setReduced]=useState(match.matches);
  const [moonPhase,setMoonPhase]=useState<number>();
  const [computed,setComputed]=useState<Chart>();
  const [choices,setChoices]=useState<Card[]>([]);
  const [revealed,setRevealed]=useState<number[]>([]);
  const [preparing,setPreparing]=useState(false),[error3d,setError3d]=useState("");
  const [sampling,setSampling]=useState(false),[report,setReport]=useState<FrameReport>();
  const collect=useCallback((value:FrameReport)=>{setReport(value);setSampling(false);},[]);
  const artwork=useLoad<Artwork>(world==="tarot"?"/tarot-art.json":null);
  const faces=choices.map(card=>Object.keys(artwork.value||{}).indexOf(tarotKey(card)));
  function pick(index:number) {
    if(choices[index])setRevealed(prior=>prior.includes(index)?prior:[...prior,index]);
  }
  async function prepare() {
    if(preparing)return;
    setPreparing(true);setError3d("");
    try{
      const {cards}=await post<{cards:Card[]}>("/api/readings",{spread:"three"});
      setRevealed([]);setChoices(cards);
      document.querySelector(".viewport")?.scrollIntoView();
    }catch(error){setError3d((error as Error).message);}finally{setPreparing(false);}
  }
  useEffect(()=>{
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    const change=()=>setReduced(motion.matches);
    motion.addEventListener("change",change);window.addEventListener("popstate",syncWorld);
    return ()=>{motion.removeEventListener("change",change);window.removeEventListener("popstate",syncWorld);};
  },[syncWorld]);
  const entrance = world==="hall";
  useEffect(()=>{
    if(!entrance || reduced)return;
    const image=document.querySelector(".cosmic-art img");
    if(!image)return;
    const motion=gsap.fromTo(image,{scale:1.025},{scale:1.095,duration:18,yoyo:true,repeat:-1,ease:"sine.inOut"});
    return ()=>{motion.revert();};
  },[entrance,reduced]);
  return <>
   <div className={entrance?"viewport entrance":"viewport"} data-world={world}>
    {entrance && <div className="cosmic-art" aria-hidden="true"><img src="/hall/brandbook-hero.webp" alt="" fetchPriority="high"/></div>}
    <div className="world-scene"><SceneBoundary><Suspense fallback={<p className="fallback">3D орчин ачаалж байна…</p>}>
      <Scene world={world} quality={quality} reduced={reduced} phase={moonPhase} planets={computed?.planets} onSelect={select} onSample={sampling?collect:undefined} selectionReady={choices.length===3} revealed={revealed} onPick={pick} faces={faces}/>
    </Suspense></SceneBoundary></div>
    <header className="observatory-header">
      <button className="brand" onClick={()=>select("hall")}><ActionIcon name="home"/> <span>HORARY.WORLD<small>Сансрын хэмнэл · Тэнгэрийн зураглал</small></span></button>
      <div className="top-links" aria-label="Үндсэн цэс">
        <button type="button" aria-pressed={entrance} onClick={()=>select("hall")}><ActionIcon name="home"/> Нүүр</button>
        {destinations.map(id=><button key={id} type="button" aria-pressed={world===id} onClick={()=>select(id)}><WorldIcon world={id}/> {portals[id].title}</button>)}
        <a href="/birth-chart">Төрсөн үеийн зураглал</a>
        <a href="/compatibility">Нийцэл</a>
      </div>
      <a className="header-research" href="#research">Судалгааны сан</a>
      <a className="header-report" href="/horary"><ActionIcon name="report"/> Хорарын тайлан</a>
      {!entrance && <label className="quality">Дүрслэл <select value={quality} onChange={e=>setQuality(e.target.value as Quality)}>
        <option value="performance">Хөнгөн</option><option value="balanced">Тэнцвэртэй</option><option value="cinematic">Өндөр чанар</option></select></label>}
    </header>
    <main className="overlay">
      {entrance ? <>
        <h1>HORARY.WORLD</h1>
        <p className="hero-tagline">Сансрын хүч · Таны ирээдүй</p>
        <p>Сарны мөчлөг, 12 орд, түүхэн Таро болон Хорарын тэнгэрийн зураглалыг нэг орчноос судлаарай.</p>
        <button className="primary" onClick={()=>select("moon")}>Одоо үзэх <ActionIcon name="next"/></button>
      </> : <>
        <h1>{worlds[world].label}</h1>
        <p>{worlds[world].detail}</p>
        <a className="primary" href="#research">Судлах <ActionIcon name="down"/></a>
      </>}
    </main>
    {entrance && <LunarStatus onOpen={()=>select("moon")}/>}
    <nav id="worlds" className="world-nav" aria-label="Ертөнц сонгох">
      {destinations.map(id=><button className="world-card" type="button" key={id} aria-pressed={id===world} onClick={()=>select(id)}>
        {entrance?<img className="world-card-art" src={`/hall/portals/${id}.webp`} alt="" width="208" height="113"/>:
          <span className="portal-glyph" aria-hidden="true"><WorldIcon world={id}/></span>}
        <span className="world-card-copy"><strong>{portals[id].title}</strong><small>{portals[id].description}</small></span>
        <span className="portal-arrow"><ActionIcon name="next"/></span>
      </button>)}
      {entrance&&<a className="world-card" href="/birth-chart">
        <img className="world-card-art" src="/hall/portals/birth.webp" alt="" width="197" height="113"/>
        <span className="world-card-copy"><strong>Төрсөн зурхай</strong><small>Төрсөн агшны тэнгэрийн зураглал</small></span>
        <span className="portal-arrow"><ActionIcon name="next"/></span>
      </a>}
    </nav>
   </div>
   {entrance&&<div className="cosmic-shortcuts" aria-label="Зурхайн хэрэгслүүд">
     <article className="shortcut-zodiac">
       <img src="/hall/portals/leo.webp" alt="" loading="lazy"/>
       <h2><WorldIcon world="zodiac"/> Зурхайн 12 орд</h2>
       <p>Орд бүрийн махбод, төлөөлөгч гараг.</p>
       <button onClick={()=>select("zodiac")}>Дэлгэрэнгүй <ActionIcon name="next"/></button>
     </article>
     <article className="shortcut-compatibility">
       <h2><ActionIcon name="chart"/> Зурхайн нийцэл</h2>
       <img src="/hall/portals/compatibility.webp" alt="" loading="lazy"/>
       <a href="/compatibility">Дэлгэрэнгүй <ActionIcon name="next"/></a>
     </article>
     <article className="shortcut-tarot">
       <h2><WorldIcon world="tarot"/> Тарогийн мэргэлэг</h2>
       <img src="/hall/portals/reading.webp" alt="" loading="lazy"/>
       <button onClick={()=>select("tarot")}>Карт үзэх <ActionIcon name="next"/></button>
     </article>
     <MoonCalendarPreview/>
   </div>}
   <section id="research" className="research">
    <h2>{world==="hall"?"Судалгааны сан":worlds[world].label}</h2>
    <details className="record">
      <summary>Дүрслэлийн гүйцэтгэл хэмжих</summary>
      <button disabled={sampling} onClick={()=>{setReport(undefined);setSampling(true);document.querySelector(".viewport")?.scrollIntoView();}}>
        {sampling?"180 кадр хэмжиж байна…":"Хэмжилт эхлүүлэх"}
      </button>
      {report&&<p role="status">{report.frames} кадр · {report.fps.toFixed(1)} FPS · p95 {report.p95.toFixed(1)} ms<br/>
        {report.draws} draw calls · {report.triangles} гурвалжин · {report.textures} текстур · {report.geometries} геометр<br/>
        3D ачаалал {report.sceneLoadMs.toFixed(0)} ms · {report.quality} · GPU {report.gpu}{report.jsHeapMiB!==undefined&&<> · JS heap {report.jsHeapMiB.toFixed(1)} MiB</>}
      </p>}
    </details>
    {world==="moon"?<MoonResearch onPhase={phase=>{setMoonPhase(phase);document.querySelector(".viewport")?.scrollIntoView();}}/>:world==="zodiac"?<ZodiacResearch/>:world==="tarot"?<TarotResearch prepare={prepare} choices={choices} revealed={revealed} pick={pick} preparing={preparing} error3d={error3d}/>:world==="horary"?<HoraryResearch onChart={setComputed}/>:
      <div className="signs">{destinations.map(id=><button key={id} onClick={()=>select(id)}>{worlds[id].label} <ActionIcon name="launch"/></button>)}</div>}
    <PublishedTopics category={world}/>
   </section>
    {entrance&&<footer className="cosmic-footer">
      <button className="brand" onClick={()=>{select("hall");document.querySelector(".viewport")?.scrollIntoView();}}><ActionIcon name="home"/> HORARY.WORLD</button>
      <div>{destinations.map(id=><button key={id} onClick={()=>{select(id);document.querySelector(".viewport")?.scrollIntoView();}}><WorldIcon world={id}/> {portals[id].title}</button>)}</div>
      <a href="#research">Судалгааны сан</a>
    </footer>}
  </>;
}
