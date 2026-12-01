import { timingSafeEqual } from "node:crypto";
import { Prisma, PrismaClient, ResearchCategory } from "@prisma/client";

let database: PrismaClient | undefined;
const db = () => database ??= new PrismaClient();

async function backend(request: Request) {
  const origin = process.env.HORARY_API_ORIGIN || "http://127.0.0.1:8181";
  const url = new URL(request.url);
  let body:string|undefined;
  try{if(request.method==="POST")body=await readBody(request);}
  catch(error){return reply({error:error instanceof TooLarge?"payload-too-large":"invalid-research-data"},error instanceof TooLarge?413:400);}
  return fetch(origin + url.pathname + url.search, {
    method: request.method,
    headers: {authorization:request.headers.get("authorization") ?? "", "content-type":"application/json"},
    body,
    cache:"no-store",
    signal:AbortSignal.timeout(8000),
    redirect:"error",
  }).then(response=>new Response(response.body,{status:response.status,headers:{
    "Content-Type":response.headers.get("Content-Type") ?? "application/json",
    "Cache-Control":"no-store",
  }})).catch(()=>reply({error:"research-unavailable"},503));
}

export function cmsEnabled() {
  return process.env.HORARY_POSTGRES_CMS === "1";
}

function authorized(request:Request) {
  const expected=process.env.HORARY_STAGE_ADMIN_TOKEN ?? "";
  const actual=request.headers.get("authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1] ?? "";
  return /^[a-f0-9]{64}$/.test(expected) && actual.length===expected.length &&
    timingSafeEqual(Buffer.from(actual),Buffer.from(expected));
}

const MAX_BODY=8192;

async function readBody(request:Request) {
  const length=request.headers.get("content-length");
  if(length!==null && Number(length)>MAX_BODY)throw new TooLarge();
  const reader=request.body?.getReader();
  if(!reader)return "";
  const decoder=new TextDecoder();
  let size=0, body="";
  try {
    while(true){
      const {done,value}=await reader.read();
      if(done)return body+decoder.decode();
      size+=value.byteLength;
      if(size>MAX_BODY){
        await reader.cancel();
        throw new TooLarge();
      }
      body+=decoder.decode(value,{stream:true});
    }
  }finally{reader.releaseLock();}
}

function reply(value:unknown,status=200) {
  return Response.json(value,{status,headers:{"Cache-Control":"no-store"}});
}

export async function readResearch(request:Request) {
  if(!cmsEnabled())return backend(request);
  try{return reply({topics:await db().researchPublication.findMany({orderBy:{slug:"asc"}})});}
  catch{return reply({error:"research-unavailable"},503);}
}

class TooLarge extends Error {}
class Invalid extends Error {}
class Conflict extends Error {}

function field(value:unknown,max:number) {
  if(typeof value!=="string" || !value.trim() || value.trim().length>max)throw new Invalid();
  return value.trim();
}

function content(data:Record<string,unknown>) {
  const category=field(data.category,10);
  if(!Object.hasOwn(ResearchCategory,category))throw new Invalid();
  const source=field(data.source,300);
  let url:URL;
  try{url=new URL(source);}catch{throw new Invalid();}
  if(url.protocol!=="https:" || !url.hostname || url.username || url.password)throw new Invalid();
  return {category:category as ResearchCategory,title:field(data.title,120),body:field(data.body,1600),source};
}

export async function administerResearch(request:Request) {
  if(!cmsEnabled())return backend(request);
  if(!authorized(request))return reply({error:"unauthorized"},401);
  try {
    if(request.method==="GET"){
      const [topics,audit]=await db().$transaction([
        db().researchDraft.findMany({orderBy:{slug:"asc"}}),
        db().researchAudit.findMany({orderBy:{id:"desc"},take:50,select:{slug:true,version:true,action:true,at:true}}),
      ]);
      return reply({topics,audit});
    }

    const data=JSON.parse(await readBody(request)) as Record<string,unknown>|null;
    if(!data || typeof data!=="object" || Array.isArray(data))throw new Invalid();
    const {slug,action,version}=data;
    if(typeof slug!=="string" || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(slug) ||
       (action!=="save" && action!=="publish") || typeof version!=="number" ||
       !Number.isInteger(version) || version<0 || version>=2147483647)throw new Invalid();

    const values=action==="save"?content(data):undefined;
    const next=await db().$transaction(async tx=>{
      const draft=await tx.researchDraft.findUnique({where:{slug}});
      if((draft?.version ?? 0)!==version)throw new Conflict();
      if(values){
        await tx.researchDraft.upsert({
          where:{slug},create:{slug,...values,version:version+1},
          update:{...values,version:version+1},
        });
      }else{
        if(!draft)throw new Invalid();
        const published_at=new Date();
        await tx.researchPublication.upsert({
          where:{slug},create:{...draft,published_at},update:{...draft,published_at},
        });
      }
      const nextVersion=values?version+1:version;
      await tx.researchAudit.create({data:{slug,action,version:nextVersion}});
      return nextVersion;
    },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
    return reply({slug,action,version:next});
  } catch(error){
    if(error instanceof TooLarge)return reply({error:"payload-too-large"},413);
    if(error instanceof Invalid || error instanceof SyntaxError)return reply({error:"invalid-research-data"},400);
    if(error instanceof Conflict || (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002","P2034"].includes(error.code)))return reply({error:"version-conflict"},409);
    return reply({error:"research-unavailable"},503);
  }
}
