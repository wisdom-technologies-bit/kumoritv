import Link from "next/link";
import Image from "next/image";
import { Search, ArrowLeft, Sparkles } from "lucide-react";

type Item = {
  id:number;
  title:{romaji:string;english?:string|null};
  coverImage:{large:string;extraLarge?:string};
  averageScore?:number|null;
  format?:string|null;
  seasonYear?:number|null;
};
type BrowseParams={q?:string;sort?:string;season?:string};
const QUERY=`query($search:String,$sort:[MediaSort],$season:MediaSeason,$year:Int){
  Page(page:1,perPage:30){
    media(type:ANIME,isAdult:false,search:$search,sort:$sort,season:$season,seasonYear:$year){
      id title{romaji english} coverImage{large extraLarge} averageScore format seasonYear
    }
  }
}`;

export default async function BrowsePage({searchParams}:{searchParams:Promise<BrowseParams>}) {
  const {q="",sort="",season=""}=await searchParams;
  const now=new Date();
  const month=now.getUTCMonth()+1;
  const currentSeason=month<=3?"WINTER":month<=6?"SPRING":month<=9?"SUMMER":"FALL";
  const activeSeason=season==="current"?currentSeason:undefined;
  const activeSort=q.trim()?"SEARCH_MATCH":sort==="trending"?"TRENDING_DESC":"POPULARITY_DESC";
  let items:Item[]=[];
  let failed=false;
  try{
    const response=await fetch("https://graphql.anilist.co",{
      method:"POST",
      headers:{"content-type":"application/json",accept:"application/json"},
      body:JSON.stringify({query:QUERY,variables:{search:q.trim()||null,sort:[activeSort],season:activeSeason||null,year:activeSeason?now.getUTCFullYear():null}}),
      next:{revalidate:300}
    });
    if(!response.ok)failed=true;
    else{const json=await response.json();items=json.data?.Page?.media||[];}
  }catch{failed=true;}
  const heading=q.trim()?`Results for “${q.trim()}”`:activeSeason?"This season":sort==="trending"?"Trending anime":"Explore anime";
  return <main className="shell">
    <header className="topbar glass">
      <Link className="brand" href="/">kumori<i>tv.</i></Link>
      <Link href="/" className="meta"><ArrowLeft size={14} style={{display:"inline",verticalAlign:"middle"}}/> Home</Link>
      <form className="search" action="/browse"><Search size={16}/><input name="q" defaultValue={q} placeholder="Search anime…" aria-label="Search anime"/></form>
    </header>
    <section className="section">
      <div className="eyebrow"><Sparkles size={13} style={{display:"inline",verticalAlign:"middle"}}/> DISCOVER YOUR NEXT FAVOURITE</div>
      <h1 style={{fontFamily:"Space Grotesk"}}>{heading}</h1>
      <p className="sub">A world of stories, waiting to be found.</p>
      <div className="actions" style={{margin:"22px 0 26px"}}>
        <Link className={sort==="trending"?"btn primary":"btn"} href="/browse?sort=trending">Trending</Link>
        <Link className={activeSeason?"btn primary":"btn"} href="/browse?season=current">This season</Link>
        <Link className={!sort&&!activeSeason&&!q?"btn primary":"btn"} href="/browse">Popular</Link>
      </div>
      {items.length?<div className="rail" style={{gridAutoColumns:"minmax(150px,1fr)",gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))",gridAutoFlow:"row"}}>
        {items.map(a=><Link className="anime" href={`/anime/${a.id}`} key={a.id}>
          <Image className="poster" src={a.coverImage.extraLarge||a.coverImage.large} alt={a.title.english||a.title.romaji} width={320} height={450}/>
          <h3>{a.title.english||a.title.romaji}</h3>
          <div className="meta">★ {a.averageScore?(a.averageScore/10).toFixed(1):"—"} · {a.format||"Anime"}{a.seasonYear?` · ${a.seasonYear}`:""}</div>
        </Link>)}
      </div>:<p className="empty">{failed?"The catalogue is temporarily unavailable. Please try again.":q?"No results found. Try another title.":"No anime found for this selection."}</p>}
    </section>
  </main>;
}
