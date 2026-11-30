import { Component, lazy, Suspense, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { destinations, worlds, type Quality, type World } from "./worlds";
import "./style.css";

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
function TarotResearch(){
  const {value,error,retry}=useLoad<Catalogue>("/api/catalog");
  const {value:art}=useLoad<Artwork>("/tarot-art.json");
  const [shown,setShown]=useState<Card[]>([]),[filter,setFilter]=useState(""),[status,setStatus]=useState(""),[busy,setBusy]=useState(false);
  const spreads=Object.entries(value?.spreads||{});
  function image(card:Card){
    const key=card.arcana==="major"?"major:"+card.card_number:card.suit?.toLowerCase()+":"+card.rank;
    return art?.[key];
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
    <form onSubmit={draw}>
      <label>Дэлгэлт<select name="spread" disabled={!value}>{spreads.map(([key])=><option key={key} value={key}>{key}</option>)}</select></label>
      <button disabled={!value||busy}>Карт сугалах</button>
    </form>
    {status&&<p role="alert">{status}</p>}
    <div className="tarot-fan">{shown.map(card=><figure key={card.id}>
      {image(card)&&<img src={image(card)} alt={card.name} className={card.orientation==="reversed"?"reversed":""} width="300" height="527"/>}
      <figcaption>{card.name} · {card.orientation==="reversed"?"урвуу":"босоо"}</figcaption>
    </figure>)}</div>
    <label>78 картаас хайх<input type="search" value={filter} onChange={e=>setFilter(e.target.value)}/></label>
    <ul className="tarot-fan">{value?.cards.filter(card=>card.name.toLowerCase().includes(filter.toLowerCase())).map(card=><li key={card.id}>
      {image(card)&&<img src={image(card)} alt={card.name} loading="lazy" width="300" height="527"/>}<span>{card.name}</span>
    </li>)}</ul>
    <p><a href="https://tarostarot.com/tarot-card-data">1909 RWS дүрслэл · Taro’s Tarot / Holly Voley</a> · <a href="https://en.wikisource.org/wiki/The_Pictorial_Key_to_the_Tarot/Part_3">Уэйтийн түүхэн тайлал</a></p>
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
function App(){
  const match=matchMedia("(prefers-reduced-motion: reduce)");
  const initial=new URLSearchParams(location.search).get("world")||"hall";
  const [world,setWorld]=useState<World>(Object.hasOwn(worlds,initial)?initial as World:"hall");
  const [quality,setQuality]=useState<Quality>(matchMedia("(pointer: coarse)").matches?"performance":"balanced");
  const [reduced,setReduced]=useState(match.matches);
  const [moonPhase,setMoonPhase]=useState<number>();
  const [computed,setComputed]=useState<Chart>();
  useEffect(()=>{
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    const change=()=>setReduced(motion.matches);
    const changeWorld=()=>{const key=new URLSearchParams(location.search).get("world")||"hall";setWorld(Object.hasOwn(worlds,key)?key as World:"hall");};
    motion.addEventListener("change",change);window.addEventListener("popstate",changeWorld);
    return ()=>{motion.removeEventListener("change",change);window.removeEventListener("popstate",changeWorld);};
  },[]);
  function select(next:World){if(next===world)return;setWorld(next);history.pushState(null,"","?world="+next);}
  return <>
   <div className="viewport">
    <div className="world-scene"><SceneBoundary><Suspense fallback={<p className="fallback">3D орчин ачаалж байна…</p>}>
      <Scene world={world} quality={quality} reduced={reduced} phase={moonPhase} planets={computed?.planets} onSelect={select}/>
    </Suspense></SceneBoundary></div>
    <header><button className="brand" onClick={()=>select("hall")}>◈ HORARY</button>
      <label className="quality">Дүрслэл <select value={quality} onChange={e=>setQuality(e.target.value as Quality)}>
      <option value="performance">Performance</option><option value="balanced">Balanced</option><option value="cinematic">Cinematic</option></select></label>
    </header>
    <main className="overlay">
      <h1>{world==="hall"?"DISCOVER YOUR DESTINY.":worlds[world].label}</h1>
      <p>{worlds[world].detail}</p>
      <a className="primary" href={world==="hall"?"#worlds":"#research"}>{world==="hall"?"Ертөнц сонгох ↓":"Судлах ↓"}</a>
    </main>
    <nav id="worlds" aria-label="Ертөнц сонгох">
      {destinations.map(id=><button key={id} aria-pressed={id===world} onClick={()=>select(id)}>{worlds[id].label}</button>)}
    </nav>
   </div>
   <section id="research" className="research">
    <h2>{world==="hall"?"Судалгааны сан":worlds[world].label}</h2>
    {world==="moon"?<MoonResearch onPhase={phase=>{setMoonPhase(phase);document.querySelector(".viewport")?.scrollIntoView();}}/>:world==="zodiac"?<ZodiacResearch/>:world==="tarot"?<TarotResearch/>:world==="horary"?<HoraryResearch onChart={setComputed}/>:
      <div className="signs">{destinations.map(id=><button key={id} onClick={()=>select(id)}>{worlds[id].label} ↗</button>)}</div>}
   </section>
  </>;
}
createRoot(document.getElementById("root")!).render(<App/>);
