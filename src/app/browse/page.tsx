import Link from "next/link";
import Image from "next/image";
import { Sparkles } from "lucide-react";
import SiteHeader from "@/components/site-header";

type Item = {
  id:number;
  title:{romaji:string;english?:string|null};
  coverImage:{large:string;extraLarge?:string};
  averageScore?:number|null;
  format?:string|null;
  seasonYear?:number|null;
};
type BrowseParams={q?:string;sort?:string;season?:string;genre?:string;format?:string;year?:string;minScore?:string;page?:string};
type PageInfo={currentPage:number;hasNextPage:boolean;lastPage:number;total:number};
const GENRES=["Action","Adventure","Comedy","Drama","Fantasy","Horror","Mahou Shoujo","Mecha","Music","Mystery","Psychological","Romance","Sci-Fi","Slice of Life","Sports","Supernatural","Thriller"];
const FORMATS=["TV","TV_SHORT","MOVIE","SPECIAL","OVA","ONA","MUSIC"];
const QUERY=`query($page:Int!,$search:String,$sort:[MediaSort],$season:MediaSeason,$year:Int,$genre:[String],$format:[MediaFormat],$minScore:Int){
  Page(page:$page,perPage:30){
    pageInfo{currentPage hasNextPage lastPage total}
    media(type:ANIME,isAdult:false,search:$search,sort:$sort,season:$season,seasonYear:$year,genre_in:$genre,format_in:$format,averageScore_greater:$minScore){
      id title{romaji english} coverImage{large extraLarge} averageScore format seasonYear
    }
  }
}`;

export default async function BrowsePage({searchParams}:{searchParams:Promise<BrowseParams>}) {
  const {q="",sort="",season="",genre="",format="",year="",minScore="",page="1"}=await searchParams;
  const parsedPage=Number(page);
  const currentPage=Number.isInteger(parsedPage)&&parsedPage>=1&&parsedPage<=1000?parsedPage:1;
  const safeGenre=GENRES.includes(genre)?genre:undefined;
  const safeFormat=FORMATS.includes(format)?format:undefined;
  const parsedYear=Number(year);
  const safeYear=Number.isInteger(parsedYear)&&parsedYear>=1940&&parsedYear<=new Date().getUTCFullYear()+2?parsedYear:undefined;
  const parsedScore=Number(minScore);
  const safeScore=Number.isInteger(parsedScore)&&parsedScore>=1&&parsedScore<=100?parsedScore:undefined;
  const safeSeason=["WINTER","SPRING","SUMMER","FALL"].includes(season)?season:undefined;
  const now=new Date();
  const month=now.getUTCMonth()+1;
  const currentSeason=month<=3?"WINTER":month<=6?"SPRING":month<=9?"SUMMER":"FALL";
  const activeSeason=season==="current"?currentSeason:safeSeason;
  const activeSort=q.trim()?"SEARCH_MATCH":sort==="trending"?"TRENDING_DESC":"POPULARITY_DESC";
  let items:Item[]=[];
  let pageInfo:PageInfo={currentPage,hasNextPage:false,lastPage:1,total:0};
  let failed=false;
  try{
    const response=await fetch("https://graphql.anilist.co",{
      method:"POST",
      headers:{"content-type":"application/json",accept:"application/json"},
      body:JSON.stringify({query:QUERY,variables:{page:currentPage,search:q.trim()||null,sort:[activeSort],season:activeSeason||null,year:activeSeason?(safeYear||now.getUTCFullYear()):safeYear||null,genre:safeGenre?[safeGenre]:null,format:safeFormat?[safeFormat]:null,minScore:safeScore||null}}),
      next:{revalidate:300}
    });
    if(!response.ok)failed=true;
    else{const json=await response.json();items=json.data?.Page?.media||[];pageInfo=json.data?.Page?.pageInfo||pageInfo;}
  }catch{failed=true;}
  const heading=q.trim()?`Results for “${q.trim()}”`:activeSeason?"This season":sort==="trending"?"Trending anime":"Explore anime";
  const pageHref=(target:number)=>{
    const params=new URLSearchParams();
    if(q.trim())params.set("q",q.trim());
    if(sort)params.set("sort",sort);
    if(season)params.set("season",season);
    if(safeGenre)params.set("genre",safeGenre);
    if(safeFormat)params.set("format",safeFormat);
    if(safeYear)params.set("year",String(safeYear));
    if(safeScore)params.set("minScore",String(safeScore));
    params.set("page",String(target));
    return `/browse?${params.toString()}`;
  };
  return <main className="shell">
    <SiteHeader active={q.trim() ? "explore" : season === "current" ? "seasonal" : sort === "trending" ? "trending" : "explore"} query={q} />
    <section className="section">
      <div className="eyebrow"><Sparkles size={13} style={{display:"inline",verticalAlign:"middle"}}/> DISCOVER YOUR NEXT FAVOURITE</div>
      <h1 style={{fontFamily:"Space Grotesk"}}>{heading}</h1>
      <p className="sub">A world of stories, waiting to be found.</p>
      <form action="/browse" method="get" className="browse-filter-panel" aria-label="Catalogue filters">
        <input type="hidden" name="q" value={q}/>
        <label>Genre
          <select name="genre" defaultValue={safeGenre||""}><option value="">All genres</option>{GENRES.map(value=><option key={value} value={value}>{value}</option>)}</select>
        </label>
        <label>Format
          <select name="format" defaultValue={safeFormat||""}><option value="">All formats</option>{FORMATS.map(value=><option key={value} value={value}>{value.replace("_"," ")}</option>)}</select>
        </label>
        <label>Season
          <select name="season" defaultValue={safeSeason||""}><option value="">Any season</option>{["WINTER","SPRING","SUMMER","FALL"].map(value=><option key={value} value={value}>{value[0]+value.slice(1).toLowerCase()}</option>)}</select>
        </label>
        <label>Year
          <input name="year" type="number" min="1940" max={new Date().getUTCFullYear()+2} placeholder="Any year" defaultValue={safeYear||""}/>
        </label>
        <label>Minimum score
          <select name="minScore" defaultValue={safeScore||""}><option value="">Any score</option>{[50,60,70,75,80,85,90].map(value=><option key={value} value={value}>{value}/100</option>)}</select>
        </label>
        <button className="btn primary" type="submit">Apply filters</button>
        <Link className="btn" href={q.trim()?"/browse?q="+encodeURIComponent(q.trim()):"/browse"}>Reset</Link>
      </form>
      <div className="actions" style={{margin:"22px 0 26px"}}>
        <Link className={sort==="trending"?"btn primary":"btn"} href="/browse?sort=trending">Trending</Link>
        <Link className={activeSeason?"btn primary":"btn"} href="/browse?season=current">This season</Link>
        <Link className={!sort&&!activeSeason&&!q?"btn primary":"btn"} href="/browse">Popular</Link>
      </div>
      {items.length?<div className="rail" style={{gridAutoColumns:"minmax(150px,1fr)",gridTemplateColumns:"repeat(auto-fill,minmax(150px,1fr))",gridAutoFlow:"row"}}>
        {items.map(a=><Link className="anime" href={`/anime/${a.id}`} key={a.id}>
          <Image className="poster" src={a.coverImage.extraLarge||a.coverImage.large} alt={a.title.english||a.title.romaji} width={320} height={450} sizes="(max-width: 480px) 132px, (max-width: 760px) 145px, (max-width: 1100px) 20vw, 16vw" quality={75}/>
          <h3>{a.title.english||a.title.romaji}</h3>
          <div className="meta">★ {a.averageScore?(a.averageScore/10).toFixed(1):"—"} · {a.format||"Anime"}{a.seasonYear?` · ${a.seasonYear}`:""}</div>
        </Link>)}
      </div>:<p className="empty">{failed?"The catalogue is temporarily unavailable. Please try again.":q?"No results found. Try another title.":"No anime found for this selection."}</p>}
      {!failed&&pageInfo.total>0&&<nav className="browse-pagination" aria-label="Search result pages">
        <span className="browse-pagination-count">Page {pageInfo.currentPage} of {pageInfo.lastPage} · {pageInfo.total.toLocaleString()} results</span>
        <div className="browse-pagination-actions">
          {pageInfo.currentPage>1?<Link className="btn" href={pageHref(pageInfo.currentPage-1)} rel="prev">Previous</Link>:<span className="btn browse-page-disabled" aria-disabled="true">Previous</span>}
          {pageInfo.hasNextPage?<Link className="btn primary" href={pageHref(pageInfo.currentPage+1)} rel="next">Next</Link>:<span className="btn browse-page-disabled" aria-disabled="true">Next</span>}
        </div>
      </nav>}
    </section>
  </main>;
}
