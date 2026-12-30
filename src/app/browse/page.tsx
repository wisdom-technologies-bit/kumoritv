import Link from "next/link";
import Image from "next/image";
import { Search, ArrowLeft } from "lucide-react";

type Item = { id:number; title:{romaji:string;english?:string|null}; coverImage:{large:string;extraLarge?:string}; averageScore?:number|null; format?:string|null };
export default async function BrowsePage({searchParams}:{searchParams:Promise<{q?:string}>}) {
  const {q=""}=await searchParams;
  const query=`query($search:String){Page(page:1,perPage:30){media(type:ANIME,search:$search,isAdult:false,sort:SEARCH_MATCH){id title{romaji english} coverImage{large extraLarge} averageScore format}}}`;
  let items:Item[]=[];
  if(q.trim())try{const r=await fetch("https://graphql.anilist.co",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({query,variables:{search:q.trim()}}),next:{revalidate:300}});if(r.ok){const j=await r.json();items=j.data?.Page?.media||[]}}catch{}
  return <main className="shell"><header className="topbar glass"><Link className="brand" href="/">kumori<i>tv.</i></Link><Link href="/" className="meta"><ArrowLeft size={14} style={{display:"inline",verticalAlign:"middle"}}/> Home</Link><form className="search" action="/browse"><Search size={16}/><input name="q" defaultValue={q} placeholder="Search anime…" aria-label="Search anime"/></form></header>
  <section className="section"><h1 style={{fontFamily:"Space Grotesk"}}>{q? `Results for “${q}”`:"Explore anime"}</h1><p className="sub">A world of stories, waiting to be found.</p>
  {items.length?<div className="rail" style={{gridAutoColumns:"minmax(150px,1fr)",gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))",gridAutoFlow:"row"}}>{items.map(a=><Link className="anime" href={`/anime/${a.id}`} key={a.id}><Image className="poster" src={a.coverImage.extraLarge||a.coverImage.large} alt={a.title.english||a.title.romaji} width={320} height={450}/><h3>{a.title.english||a.title.romaji}</h3><div className="meta">★ {a.averageScore? (a.averageScore/10).toFixed(1):"—"} · {a.format||"Anime"}</div></Link>)}</div>:<p className="empty">{q?"No results found. Try another title.":"Search for a title to get started."}</p>}</section></main>
}