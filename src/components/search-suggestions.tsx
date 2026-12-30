"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search } from "lucide-react";

type Suggestion={id:number;title:string;romaji:string;image:string;format?:string;year?:number};

export default function SearchSuggestions({query=""}:{query?:string}){
  const [value,setValue]=useState(query);
  const [items,setItems]=useState<Suggestion[]>([]);
  const [open,setOpen]=useState(false);
  const [loading,setLoading]=useState(false);
  const root=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const term=value.trim();
    if(term.length<2){setItems([]);setLoading(false);return;}
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      setLoading(true);
      try{
        const response=await fetch("/api/catalog/suggest?q="+encodeURIComponent(term),{signal:controller.signal});
        const data=await response.json();
        setItems(Array.isArray(data.items)?data.items:[]);
      }catch{if(!controller.signal.aborted)setItems([]);}
      finally{if(!controller.signal.aborted)setLoading(false);}
    },250);
    return()=>{clearTimeout(timer);controller.abort();};
  },[value]);
  useEffect(()=>{
    function outside(event:PointerEvent){if(!root.current?.contains(event.target as Node))setOpen(false);}
    document.addEventListener("pointerdown",outside);
    return()=>document.removeEventListener("pointerdown",outside);
  },[]);
  return <div className="search site-search suggestion-search" ref={root}>
    <Search size={16} aria-hidden="true"/>
    <form action="/browse" role="search">
      <input name="q" value={value} onChange={event=>{setValue(event.target.value);setOpen(true);}} onFocus={()=>setOpen(true)} placeholder="Find your next anime…" aria-label="Search anime" aria-autocomplete="list" aria-expanded={open&&value.trim().length>=2} aria-controls="kumori-search-suggestions"/>
    </form>
    {open&&value.trim().length>=2&&<div className="suggestion-panel" id="kumori-search-suggestions" role="listbox" aria-label="Anime search suggestions">
      {loading&&<p className="suggestion-status">Searching anime…</p>}
      {!loading&&items.length===0&&<p className="suggestion-status">No suggestions found. Press Enter to search all results.</p>}
      {!loading&&items.map(item=><Link role="option" aria-selected="false" className="suggestion-item" key={item.id} href={`/anime/${item.id}`} onClick={()=>setOpen(false)}>
        <Image src={item.image} alt="" width={38} height={54}/>
        <span><strong>{item.title}</strong><small>{item.format||"Anime"}{item.year?` · ${item.year}`:""}</small></span>
      </Link>)}
      <Link className="suggestion-all" href={"/browse?q="+encodeURIComponent(value.trim())} onClick={()=>setOpen(false)}>See all results for “{value.trim()}”</Link>
    </div>}
  </div>;
}
