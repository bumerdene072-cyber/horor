/// <reference types="vite/client" />
import { Component, lazy, Suspense, useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { destinations, worlds, type Quality, type World } from "./worlds";
import "./style.css";
import observatory from "./observatory.webp";
import observatoryMobile from "./observatory-mobile.webp";

const portals = {
  moon: { glyph: "☽", title: "Moon", description: "Сарны фаз" },
  zodiac: { glyph: "♈", title: "Zodiac", description: "12 ордын судалгаа" },
  tarot: { glyph: "♢", title: "Tarot", description: "78 картын сан" },
  horary: { glyph: "✧", title: "Horary", description: "Асуултын зураглал" },
};

const Scene=lazy(()=>import("./scene"));
const Admin=lazy(()=>import("./admin"));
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
type FrameReport={frames:number;fps:number;p95:number};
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
function useLoad<T>(url:string) {
  const [value,setValue]=useState<T>(),[error,setError]=useState(""),[attempt,retry]=useState(0);
  useEffect(()=>{
    const abort=new AbortController();
    setError("");setValue(undefined);
    get<T>(url,{signal:abort.signal}).then(setValue).catch(e=>{if(!abort.signal.aborted)setError(e.message);});
    return ()=>abort.abort();
  },[url,attempt]);
  return {value,error,retry:()=>retry(n=>n+1)};
}
function ReadState({waiting,error,retry}:{waiting:boolean;error:string;retry:()=>void}) {
  if(error)return <p role="alert">{error} <button onClick={retry}>Дахин оролдох</button></p>;
  return waiting ? <p role="status">Өгөгдөл ачаалж байна…</p> : null;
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
    <button onClick={()=>onPhase(current.value!.phase_longitude)}>Одоогийн фазыг 3D-д харах ↑</button>
   </div>}
   <label>Хуанлийн сар (UTC)<input type="month" value={month} onChange={e=>{if(e.target.value)setMonth(e.target.value);}}/></label>
   <ReadState waiting={!value} error={error} retry={retry}/>
   {value&&<ul className="catalogue">{value.events.map(event=><li key={event.utc}><button onClick={()=>onPhase(event.quarter*90)}>{phaseNames[event.quarter]} ↑</button><time>{event.utc}</time></li>)}</ul>}
   <a href="https://science.nasa.gov/moon/moon-phases/">NASA Science · Сарны фаз</a></>;
}
function ZodiacResearch(){
  const {value,error,retry}=useLoad<{signs:Sign[]}>("/api/zodiac");
  const [selected,select]=useState("aries");
  const sign=value?.signs.find(item=>item.id===selected);
  return <><ReadState waiting={!value} error={error} retry={retry}/>
    <div className="signs">{value?.signs.map((item,i)=><button key={item.id} aria-pressed={item.id===selected} onClick={()=>select(item.id)}>{signs[i]} {item.id}</button>)}</div>
    {sign&&<div className="record"><h3>{sign.symbol} {sign.id}</h3><p>{sign.from}°–{sign.to}° · {sign.element} · {sign.modality}</p><p>Уламжлалт захирагч: {sign.ruler}</p></div>}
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
      <button disabled={preparing} onClick={prepare}>3D сонголт эхлүүлэх</button>
      {error3d&&<p role="alert">{error3d}</p>}
      {choices.length>0&&<p>3D орчин дахь гурван хөзрөөс сонгоно уу. Доорх товчоор мөн сонгож болно.</p>}
      {choices.map((card,index)=>revealed.includes(index)
        ? <div key={card.id}><strong>{card.name}</strong><CardMeaning value={meanings?.[tarotKey(card)]}/></div>
        : <button key={card.id} onClick={()=>pick(index)}>Карт {index+1} нээх</button>)}
    </section>
    <form onSubmit={draw}>
      <label>Дэлгэлт<select name="spread" disabled={!value}>{spreads.map(([key])=><option key={key} value={key}>{key}</option>)}</select></label>
      <button disabled={!value||busy}>Карт сугалах</button>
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
      <label>Сэдэв<select name="category"><option value="general">Ерөнхий</option><option value="career">Ажил</option><option value="relationship">Харилцаа</option></select></label>
      <label>Орон нутгийн огноо, цаг<input name="local" type="datetime-local" required/></label>
      <label>IANA цагийн бүс<input name="timezone" defaultValue="Asia/Ulaanbaatar" required/></label>
      <label>Өргөрөг<input name="latitude" type="number" step="any" min="-89" max="89" defaultValue="47.918" required/></label>
      <label>Уртраг<input name="longitude" type="number" step="any" min="-180" max="180" defaultValue="106.917" required/></label>
      <button disabled={busy}>Тооцоолох</button>
    </form>
    {status&&<p role="alert">{status}</p>}
    {chart&&<section aria-label="Тооцоолсон зураглал"><p>{chart.utc} · Асцендент {chart.ascendant.toFixed(2)}° · MC {chart.midheaven.toFixed(2)}°</p><ul className="catalogue">
      {chart.planets.map(p=><li key={p.body}><strong>{p.body}</strong>{p.longitude.toFixed(2)}° · {p.house} · {p.retrograde?"урвуу":"шулуун"}</li>)}
    </ul><h3>Уламжлалт сигнификатор</h3><ul className="catalogue">{chart.rules?.map(rule=><li key={rule.house}>Байшин {rule.house} · {rule.significator}</li>)}</ul>
    <h3>Аспект</h3><ul className="catalogue">{chart.aspects?.map(a=><li key={[a.a,a.b,a.aspect].join()}> {a.a} – {a.b} · {a.aspect} · {a.orb.toFixed(2)}° {a.state}</li>)}</ul>
    </section>}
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

function App(){
  const match=matchMedia("(prefers-reduced-motion: reduce)");
  const initial=new URLSearchParams(location.search).get("world")||"hall";
  const [world,setWorld]=useState<World>(Object.hasOwn(worlds,initial)?initial as World:"hall");
  const [quality,setQuality]=useState<Quality>(matchMedia("(pointer: coarse)").matches?"performance":"balanced");
  const [entered,setEntered]=useState(new URLSearchParams(location.search).has("world"));
  const [reduced,setReduced]=useState(match.matches);
  const [moonPhase,setMoonPhase]=useState<number>();
  const [computed,setComputed]=useState<Chart>();
  const [choices,setChoices]=useState<Card[]>([]);
  const [revealed,setRevealed]=useState<number[]>([]);
  const [preparing,setPreparing]=useState(false),[error3d,setError3d]=useState("");
  const [sampling,setSampling]=useState(false),[report,setReport]=useState<FrameReport>();
  const collect=useCallback((value:FrameReport)=>{setReport(value);setSampling(false);},[]);
  const artwork=useLoad<Artwork>("/tarot-art.json");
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
    const changeWorld=()=>{const key=new URLSearchParams(location.search).get("world")||"hall";setWorld(Object.hasOwn(worlds,key)?key as World:"hall");};
    motion.addEventListener("change",change);window.addEventListener("popstate",changeWorld);
    return ()=>{motion.removeEventListener("change",change);window.removeEventListener("popstate",changeWorld);};
  },[]);
  function select(next:World) {
    setEntered(true);
    if(next===world)return;
    setWorld(next);
    history.pushState(null,"","?world="+next);
  }
  const entrance = !entered && world==="hall";
  return <>
   <div className={entrance?"viewport entrance":"viewport"}>
    {entrance ? <picture className="entrance-image">
      <source media="(max-width: 680px)" srcSet={observatoryMobile}/>
      <img src={observatory} alt="" fetchPriority="high"/>
    </picture> : <div className="world-scene"><SceneBoundary><Suspense fallback={<p className="fallback">3D орчин ачаалж байна…</p>}>
      <Scene world={world} quality={quality} reduced={reduced} phase={moonPhase} planets={computed?.planets} onSelect={select} onSample={sampling?collect:undefined} selectionReady={choices.length===3} revealed={revealed} onPick={pick} faces={faces}/>
    </Suspense></SceneBoundary></div>}
    <header className="observatory-header">
      <button className="brand" onClick={()=>select("hall")}><span aria-hidden="true">✧</span> HORARY</button>
      <div className="top-links">
        <a href="#research">Судалгааны сан</a>
        <a href="/horary">Хорар тайлан</a>
      </div>
      {!entrance && <label className="quality">Дүрслэл <select value={quality} onChange={e=>setQuality(e.target.value as Quality)}>
        <option value="performance">Performance</option><option value="balanced">Balanced</option><option value="cinematic">Cinematic</option></select></label>}
    </header>
    <main className="overlay">
      {entrance ? <>
        <h1>Horary</h1>
        <p className="hero-tagline">Discover your destiny</p>
        <p>Сарны мөчлөг, 12 орд, түүхэн Таро болон Хорарын тэнгэрийн зураглалыг нэг орчноос судлаарай.</p>
        <button className="primary" onClick={()=>select("hall")}><span aria-hidden="true">✧</span> Ажиглалтын ордонд орох <span aria-hidden="true">→</span></button>
      </> : <>
        <h1>{worlds[world].label}</h1>
        <p>{worlds[world].detail}</p>
        <a className="primary" href={world==="hall"?"#worlds":"#research"}>{world==="hall"?"Ертөнц сонгох":"Судлах"} <span aria-hidden="true">↓</span></a>
      </>}
    </main>
    <nav id="worlds" className="world-nav" aria-label="Ертөнц сонгох">
      {destinations.map(id=><button key={id} aria-pressed={id===world} onClick={()=>select(id)}>
        <span className="portal-glyph" aria-hidden="true">{portals[id].glyph}</span>
        <span><strong>{portals[id].title}</strong><small>{portals[id].description}</small></span>
        <span className="portal-arrow" aria-hidden="true">↗</span>
      </button>)}
    </nav>
   </div>
   <section id="research" className="research">
    <h2>{world==="hall"?"Судалгааны сан":worlds[world].label}</h2>
    <details className="record">
      <summary>Дүрслэлийн гүйцэтгэл хэмжих</summary>
      <button disabled={sampling} onClick={()=>{setEntered(true);setReport(undefined);setSampling(true);document.querySelector(".viewport")?.scrollIntoView();}}>
        {sampling?"180 кадр хэмжиж байна…":"Хэмжилт эхлүүлэх"}
      </button>
      {report&&<p role="status">{report.frames} кадр · {report.fps.toFixed(1)} FPS · p95 {report.p95.toFixed(1)} ms</p>}
    </details>
    {world==="moon"?<MoonResearch onPhase={phase=>{setMoonPhase(phase);document.querySelector(".viewport")?.scrollIntoView();}}/>:world==="zodiac"?<ZodiacResearch/>:world==="tarot"?<TarotResearch prepare={prepare} choices={choices} revealed={revealed} pick={pick} preparing={preparing} error3d={error3d}/>:world==="horary"?<HoraryResearch onChart={setComputed}/>:
      <div className="signs">{destinations.map(id=><button key={id} onClick={()=>select(id)}>{worlds[id].label} ↗</button>)}</div>}
    <PublishedTopics category={world}/>
   </section>
  </>;
}
createRoot(document.getElementById("root")!).render(location.pathname==="/admin"?<Suspense fallback={<p>Ачаалж байна…</p>}><Admin/></Suspense>:<App/>);
