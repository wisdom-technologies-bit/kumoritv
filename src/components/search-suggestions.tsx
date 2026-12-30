"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, X } from "lucide-react";

type Suggestion={id:number;title:string;romaji:string;image:string;format?:string;year?:number};
const HISTORY_KEY="kumoritv-search-history";
const HISTORY_LIMIT=8;

export default function SearchSuggestions({query=""}:{query?:string}){
  const [value,setValue]=useState(query);
  const [items,setItems]=useState<Suggestion[]>([]);
  const [history,setHistory]=useState<string[]>([]);
  const [open,setOpen]=useState(false);
  const [loading,setLoading]=useState(false);
  const root=useRef<HTMLDivElement>(null);

  useEffect(()=>{
    try{
      const saved=JSON.parse(window.localStorage.getItem(HISTORY_KEY)||"[]");
      if(Array.isArray(saved))setHistory(saved.filter((item):item is string=>typeof item==="string").slice(0,HISTORY_LIMIT));
    }catch{setHistory([]);}
  },[]);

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

  function saveSearch(raw:string){
    const term=raw.trim().slice(0,80);
    if(!term)return;
    const next=[term,...history.filter(item=>item.toLowerCase()!==term.toLowerCase())].slice(0,HISTORY_LIMIT);
    setHistory(next);
    try{window.localStorage.setItem(HISTORY_KEY,JSON.stringify(next));}catch{/* Storage may be disabled. */}
  }
  function submitSearch(event:FormEvent<HTMLFormElement>){
    saveSearch(value);
    setOpen(false);
  }
  function removeSearch(term:string){
    const next=history.filter(item=>item!==term);
    setHistory(next);
    try{window.localStorage.setItem(HISTORY_KEY,JSON.stringify(next));}catch{/* Storage may be disabled. */}
  }
  function clearHistory(){
    setHistory([]);
    try{window.localStorage.removeItem(HISTORY_KEY);}catch{/* Storage may be disabled. */}
  }

  const hasTerm=value.trim().length>=2;
  return <div className="search site-search suggestion-search" ref={root}>
    <Search size={16} aria-hidden="true"/>
    <form action="/browse" role="search" onSubmit={submitSearch}>
      <input name="q" value={value} onChange={event=>{setValue(event.target.value);setOpen(true);}} onFocus={()=>setOpen(true)} placeholder="Find your next anime…" aria-label="Search anime" aria-autocomplete="list" aria-expanded={open} aria-controls="kumori-search-suggestions"/>
    </form>
    {open&&<div className="suggestion-panel" id="kumori-search-suggestions">
      {hasTerm?<div role="listbox" aria-label="Anime search suggestions">
        {loading&&<p className="suggestion-status" role="status">Searching anime…</p>}
        {!loading&&items.length===0&&<p className="suggestion-status">No suggestions found. Press Enter to search all results.</p>}
        {!loading&&items.map(item=><Link role="option" aria-selected="false" className="suggestion-item" key={item.id} href={`/anime/${item.id}`} onClick={()=>setOpen(false)}>
          <Image src={item.image} alt="" width={38} height={54}/>
          <span><strong>{item.title}</strong><small>{item.format||"Anime"}{item.year?` · ${item.year}`:""}</small></span>
        </Link>)}
        <Link className="suggestion-all" href={"/browse?q="+encodeURIComponent(value.trim())} onClick={()=>{saveSearch(value);setOpen(false);}}>See all results for “{value.trim()}”</Link>
      </div>:<section aria-label="Recent searches">
        <div className="history-heading"><strong>Recent searches</strong>{history.length>0&&<button type="button" onClick={clearHistory}>Clear</button>}</div>
        {history.length===0?<p className="suggestion-status">Your recent searches will appear here.</p>:history.map(term=><div className="history-item" key={term}>
          <Link href={"/browse?q="+encodeURIComponent(term)} onClick={()=>{setValue(term);setOpen(false);}}>{term}</Link>
          <button type="button" aria-label={"Remove "+term+" from search history"} onClick={()=>removeSearch(term)}><X size={14}/></button>
        </div>)}
      </section>}
    </div>}
  </div>;
}
