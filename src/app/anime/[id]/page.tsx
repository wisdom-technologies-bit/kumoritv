import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Star } from "lucide-react";
import EpisodeBrowser from "@/components/episode-browser";
import WatchlistButton from "@/components/watchlist-button";

type Anime={id:number;title:{romaji:string;english?:string|null};description?:string|null;coverImage:{extraLarge:string;large:string};bannerImage?:string|null;averageScore?:number|null;episodes?:number|null;format?:string|null;genres:string[];seasonYear?:number|null};

export default async function AnimePage({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  let anime:Anime|null=null;
  try{
    const query=`query($id:Int){Media(id:$id,type:ANIME,isAdult:false){id title{romaji english} description(asHtml:false) coverImage{extraLarge large} bannerImage averageScore episodes format genres seasonYear}}`;
    const response=await fetch("https://graphql.anilist.co",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({query,variables:{id:Number(id)}}),next:{revalidate:1800}});
    if(response.ok){const json=await response.json();anime=json.data?.Media||null;}
  }catch{}
  if(!anime)return <main className="shell"><Link href="/" className="meta">← Back home</Link><h1>Anime not found</h1></main>;
  return <main className="shell">
    <header className="topbar glass"><Link className="brand" href="/">kumori<i>tv.</i></Link><Link href="/" className="meta"><ArrowLeft size={14} style={{display:"inline",verticalAlign:"middle"}}/> Discover</Link></header>
    <section className="glass detail-panel">
      {anime.bannerImage&&<div className="detail-banner" style={{backgroundImage:`linear-gradient(0deg,#10121c,transparent),url(${anime.bannerImage})`}}/>}
      <div className="detail-content">
        <Image src={anime.coverImage.extraLarge||anime.coverImage.large} alt={anime.title.english||anime.title.romaji} width={440} height={620} className="detail-poster"/>
        <div><div className="eyebrow">KUMORITV · ANIME GUIDE</div><h1 className="detail-title">{anime.title.english||anime.title.romaji}</h1>
          <div className="meta"><Star size={13} style={{display:"inline",verticalAlign:"middle"}}/> {anime.averageScore?(anime.averageScore/10).toFixed(1):"Not rated"} · {anime.format||"Anime"} · {anime.episodes??"?"} episodes · {anime.seasonYear||""}</div>
          <p className="detail-description">{anime.description?.replace(/<[^>]+>/g," ")||"No synopsis available."}</p>
          <div className="detail-genres">{anime.genres.map(g=><span className="genre" key={g}>{g}</span>)}</div>
          <WatchlistButton animeId={anime.id}/>
          <p className="meta detail-note">Episode availability depends on provider coverage and regional rights.</p>
        </div>
      </div>
    </section>
    <EpisodeBrowser animeId={anime.id}/>
  </main>;
}
