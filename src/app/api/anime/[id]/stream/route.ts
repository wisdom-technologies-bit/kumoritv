import { NextResponse } from "next/server";

const QUERY = `query($id:Int){Media(id:$id,type:ANIME,isAdult:false){idMal}}`;

export async function GET(request: Request, { params }: { params: Promise<{id:string}> }) {
  const {id}=await params;
  if(!/^\d+$/.test(id)) return NextResponse.json({error:"Invalid AniList ID."},{status:400});
  const url=new URL(request.url);
  const episode=Number(url.searchParams.get("episode"));
  const audio=url.searchParams.get("audio")==="dub"?"dub":"sub";
  if(!Number.isInteger(episode)||episode<1||episode>2000) return NextResponse.json({error:"A valid episode number is required."},{status:400});
  const base=process.env.ANI_API_URL?.replace(/\/$/,"");
  const key=process.env.ANI_API_KEY;
  if(!base||!key) return NextResponse.json({error:"Stream service is not configured."},{status:503});
  try {
    const identity=await fetch("https://graphql.anilist.co",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({query:QUERY,variables:{id:Number(id)}}),cache:"no-store"});
    if(!identity.ok) throw new Error("AniList lookup failed");
    const result=await identity.json();
    const malId=result.data?.Media?.idMal;
    if(!malId) return NextResponse.json({error:"This title has no MAL mapping for stream lookup."},{status:404});
    const target=new URL(`${base}/v1/streams/mal/${malId}/episode/${episode}`);
    target.searchParams.set("audio",audio);
    target.searchParams.set("quality","best");
    const response=await fetch(target,{headers:{"X-API-Key":key,accept:"application/json"},cache:"no-store"});
    const data=await response.json().catch(()=>null);
    if(!response.ok) return NextResponse.json({error:data?.detail||data?.error||"No stream is available."},{status:response.status===404?404:502});
    return NextResponse.json(data,{headers:{"Cache-Control":"private, no-store"}});
  } catch {
    return NextResponse.json({error:"Could not resolve a stream right now."},{status:502});
  }
}
