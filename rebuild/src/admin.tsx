import { useState, type FormEvent } from "react";

export type Topic={slug:string;category:string;title:string;body:string;source:string;version:number};
type Log={slug:string;version:number;action:string;at:string};
const blank:Topic={slug:"",category:"moon",title:"",body:"",source:"",version:0};
const endpoint="/api/staging/admin/research";

export default function Admin(){
  const [token,setToken]=useState(""),[topics,setTopics]=useState<Topic[]>(),[logs,setLogs]=useState<Log[]>([]);
  const [draft,setDraft]=useState<Topic>(blank),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
  const set=(key:keyof Topic,value:string)=>setDraft(prior=>({...prior,[key]:value}));
  async function call(body?:object){
    const result=await fetch(endpoint,{method:body?"POST":"GET",headers:{authorization:"Bearer "+token.trim(),"content-type":"application/json"},body:body?JSON.stringify(body):undefined});
    if(!result.ok)throw new Error(result.status===401?"Админы түлхүүр буруу байна.":result.status===409?"Өөр хувилбар хадгалагдсан байна. Жагсаалтаас дахин нээнэ үү.":"Үйлдэл амжилтгүй.");
    return result.json();
  }
  async function refresh(){
    const data=await call() as {topics:Topic[];audit:Log[]};
    setTopics(data.topics);setLogs(data.audit);
  }
  async function edit(event:FormEvent,action:"save"|"publish"){
    event.preventDefault();if(busy)return;
    setBusy(true);setMessage("");
    try {
      const data=await call({...draft,action}) as {slug:string;version:number};
      setDraft(prior=>({...prior,version:data.version}));
      await refresh();
      setMessage(action==="save"?"Ноорог хадгалсан.":"Хадгалсан хувилбарыг нийтэлсэн.");
    } catch(error){setMessage((error as Error).message);}finally{setBusy(false);}
  }
  return <main className="research">
    <a href="/">↗ Ажиглалтын ордон</a><h1>Судалгааны удирдлага</h1>
    {!topics?<form onSubmit={async e=>{
      e.preventDefault();setMessage("");setBusy(true);
      try{await refresh();}catch(error){setMessage((error as Error).message);}finally{setBusy(false);}
    }}>
      <label>Staging админы түлхүүр<input type="password" autoComplete="off" required value={token} onChange={e=>setToken(e.target.value)}/></label>
      <button disabled={busy}>Нэвтрэх</button>
    </form>:<>
      <div className="signs"><button onClick={()=>setDraft(blank)}>Шинэ ноорог</button>
      {topics.map(topic=><button key={topic.slug} onClick={()=>setDraft(topic)}>{topic.title} · v{topic.version}</button>)}</div>
      <form onSubmit={e=>edit(e,"save")}>
        <label>Таних нэр<input required pattern="[a-z0-9][a-z0-9\-]{0,63}" value={draft.slug} disabled={draft.version>0} onChange={e=>set("slug",e.target.value)}/></label>
        <label>Ангилал<select value={draft.category} onChange={e=>set("category",e.target.value)}>
          <option value="moon">Сар</option><option value="zodiac">Зодиак</option><option value="tarot">Таро</option><option value="horary">Хорар</option>
        </select></label>
        <label>Гарчиг<input required maxLength={120} value={draft.title} onChange={e=>set("title",e.target.value)}/></label>
        <label>Агуулга<textarea required maxLength={1600} rows={6} value={draft.body} onChange={e=>set("body",e.target.value)}/></label>
        <label>Эх сурвалж (HTTPS)<input required type="url" maxLength={300} value={draft.source} onChange={e=>set("source",e.target.value)}/></label>
        <button disabled={busy}>Ноорог хадгалах</button>
        <button disabled={busy||draft.version===0} type="button" onClick={e=>edit(e,"publish")}>Хадгалсан хувилбарыг нийтлэх</button>
      </form>
      <h2>Үйлдлийн түүх</h2><ul>{logs.map((entry,index)=><li key={index}>{entry.at} · {entry.slug} · v{entry.version} · {entry.action}</li>)}</ul>
    </>}
    {message&&<p role="status">{message}</p>}
  </main>;
}
