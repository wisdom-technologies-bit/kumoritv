import { NextRequest, NextResponse } from "next/server";
import { boundedString } from "@/lib/api-validation";

const QUERY=`query KumoriSuggestions($search:String){Page(page:1,perPage:7){media(type:ANIME,isAdult:false,search:$search,sort:SEARCH_MATCH){id title{romaji english} coverImage{medium} format seasonYear}}}`;

export async function GET(request:NextRequest){
  const q=boundedString(request.nextUrl.searchParams.get("q") || "", 2, 80);
  if(!q)return NextResponse.json({items:[]});
  try{
    const response=await fetch("https://graphql.anilist.co",{method:"POST",headers:{"content-type":"application/json",accept:"application/json"},body:JSON.stringify({query:QUERY,variables:{search:q}}),signal:AbortSignal.timeout(7000),next:{revalidate:60}});
    if(!response.ok)return NextResponse.json({items:[]},{status:502});
    const json=await response.json();
    const items=(json.data?.Page?.media||[]).map((item:{id:number;title:{romaji:string;english?:string|null};coverImage:{medium:string};format?:string;seasonYear?:number})=>({id:item.id,title:item.title.english||item.title.romaji,romaji:item.title.romaji,image:item.coverImage.medium,format:item.format,year:item.seasonYear}));
    return NextResponse.json({items},{headers:{"Cache-Control":"public, s-maxage=60, stale-while-revalidate=120"}});
  }catch{return NextResponse.json({items:[]},{status:502});}
}