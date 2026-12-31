"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, LoaderCircle, Maximize2, Minimize2, PictureInPicture2, Play, RefreshCw } from "lucide-react";

type Episode={number:number;id?:string;title?:string};
type Provider={meta?:{title?:string;malId?:number};episodes?:Record<string,Episode[]>;error?:string};
type Stream={master_url?:string;proxied_master_url?:string;type?:string;provider?:string;quality_selected?:string;subtitles?:Array<{url:string;label:string;srclang?:string;default?:boolean}>};
type SavedProgress={episode:number;seconds:number;updatedAt:number};
type SubtitleTrack={id:number;label:string;language:string;isDefault?:boolean;external?:boolean};

function formatPlaybackTime(seconds:number){const value=Math.max(0,Math.floor(seconds));return `${Math.floor(value/60)}:${String(value%60).padStart(2,"0")}`;}

export default function EpisodeBrowser({animeId}:{animeId:number}) {
  const [data,setData]=useState<Record<string,Provider>|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [audio,setAudio]=useState<"sub"|"dub">("sub");
  const [audioPreferenceReady,setAudioPreferenceReady]=useState(false);
  const [quality,setQuality]=useState<"best"|"1080p"|"720p"|"480p"|"360p">("best");
  const [playbackSpeed,setPlaybackSpeed]=useState(1);
  const [playbackSpeedReady,setPlaybackSpeedReady]=useState(false);
  const [episode,setEpisode]=useState(1);
  const [stream,setStream]=useState<Stream|null>(null);
  const [resolving,setResolving]=useState(false);
  const [streamError,setStreamError]=useState("");
  const [playerState,setPlayerState]=useState<"idle"|"attaching"|"waiting"|"ready"|"playing">("idle");
  const [autoPlayNext,setAutoPlayNext]=useState(true);
  const [autoPlayPreferenceReady,setAutoPlayPreferenceReady]=useState(false);
  const [introSkipSeconds,setIntroSkipSeconds]=useState(90);
  const [outroSkipSeconds,setOutroSkipSeconds]=useState(60);
  const [playbackTime,setPlaybackTime]=useState(0);
  const [subtitleTracks,setSubtitleTracks]=useState<SubtitleTrack[]>([]);
  const [selectedSubtitleTrack,setSelectedSubtitleTrack]=useState(-1);
  const [subtitleSize,setSubtitleSize]=useState<"small"|"medium"|"large">("medium");
  const [subtitleBackground,setSubtitleBackground]=useState<"dark"|"clear">("dark");
  const [savedProgress,setSavedProgress]=useState<SavedProgress|null>(null);
  const [progressReady,setProgressReady]=useState(false);
  const lastProgressSaveRef=useRef(0);
  const pendingResumeRef=useRef<number|null>(null);
  const latestProgressRef=useRef<SavedProgress|null>(null);
  const nextEpisodeRef=useRef<number|undefined>(undefined);
  const autoPlayNextRef=useRef(true);
  const videoRef=useRef<HTMLVideoElement>(null);
  const playerStageRef=useRef<HTMLDivElement>(null);
  const [isFullscreen,setIsFullscreen]=useState(false);
  const [isPictureInPicture,setIsPictureInPicture]=useState(false);
  const [pictureInPictureSupported,setPictureInPictureSupported]=useState(false);
  const hlsRef=useRef<import("hls.js").default|null>(null);

  const loadEpisodes=useCallback(async()=>{
    setLoading(true);setError("");
    try{
      const response=await fetch(`/api/anime/${animeId}/episodes`);
      const json=await response.json();
      if(!response.ok)throw new Error(json.error||"Episode sources are unavailable.");
      setData(json);
    }catch(e){setError(e instanceof Error?e.message:"Episode sources are unavailable.");}
    finally{setLoading(false);}
  },[animeId]);
  useEffect(()=>{void loadEpisodes();},[loadEpisodes]);

  useEffect(()=>{
    const syncFullscreen=()=>setIsFullscreen(document.fullscreenElement===playerStageRef.current);
    document.addEventListener("fullscreenchange",syncFullscreen);
    syncFullscreen();
    return()=>document.removeEventListener("fullscreenchange",syncFullscreen);
  },[]);

  useEffect(()=>{
    const video=videoRef.current;
    if(!video)return;
    const syncPictureInPicture=()=>setIsPictureInPicture(document.pictureInPictureElement===video);
    setPictureInPictureSupported(Boolean(document.pictureInPictureEnabled&&typeof video.requestPictureInPicture==="function"));
    video.addEventListener("enterpictureinpicture",syncPictureInPicture);
    video.addEventListener("leavepictureinpicture",syncPictureInPicture);
    document.addEventListener("leavepictureinpicture",syncPictureInPicture);
    syncPictureInPicture();
    return()=>{
      video.removeEventListener("enterpictureinpicture",syncPictureInPicture);
      video.removeEventListener("leavepictureinpicture",syncPictureInPicture);
      document.removeEventListener("leavepictureinpicture",syncPictureInPicture);
    };
  },[stream]);

  async function togglePictureInPicture(){
    const video=videoRef.current;
    if(!video||!pictureInPictureSupported)return;
    try{
      if(document.pictureInPictureElement===video)await document.exitPictureInPicture();
      else{
        if(document.pictureInPictureElement)await document.exitPictureInPicture();
        await video.requestPictureInPicture();
      }
    }catch{
      setStreamError("Picture-in-picture is unavailable or was blocked by the browser. Start playback and try again.");
    }
  }

  async function toggleFullscreen(){
    const stage=playerStageRef.current;
    if(!stage)return;
    try{
      if(document.fullscreenElement===stage)await document.exitFullscreen();
      else if(!document.fullscreenElement)await stage.requestFullscreen();
      else{await document.exitFullscreen();await stage.requestFullscreen();}
    }catch{
      setStreamError("Fullscreen is unavailable in this browser or was blocked by the device.");
    }
  }

  useEffect(()=>{
    let cancelled=false;
    const loadProgress=async()=>{
      let local:SavedProgress|null=null;
      try{
        const raw=window.localStorage.getItem(`kumoritv:watch-progress:${animeId}`);
        if(raw){
          const saved=JSON.parse(raw) as Partial<SavedProgress>;
          if(Number.isSafeInteger(saved.episode)&&Number(saved.episode)>0&&Number.isFinite(saved.seconds)&&Number(saved.seconds)>=0&&Number.isFinite(saved.updatedAt)){
            local={episode:Number(saved.episode),seconds:Number(saved.seconds),updatedAt:Number(saved.updatedAt)};
          }
        }
      }catch{
        // Continue watching is optional when storage is unavailable or malformed.
      }
      let latest=local;
      try{
        const response=await fetch(`/api/watch-progress?anilistId=${animeId}`,{cache:"no-store"});
        if(response.ok){
          const json=await response.json();
          const remote=json.progress;
          if(remote){
            const synced={episode:Number(remote.episode),seconds:Number(remote.seconds),updatedAt:Number(remote.updatedAt)};
            if(Number.isSafeInteger(synced.episode)&&synced.episode>0&&Number.isFinite(synced.seconds)&&synced.seconds>=0&&Number.isFinite(synced.updatedAt)&&(!latest||synced.updatedAt>latest.updatedAt))latest=synced;
          }
        }
      }catch{
        // Local progress remains available if sync is offline or unauthenticated.
      }
      if(cancelled)return;
      if(latest){
        setSavedProgress(latest);
        try{window.localStorage.setItem(`kumoritv:watch-progress:${animeId}`,JSON.stringify(latest));}catch{}
      }
      setProgressReady(true);
    };
    void loadProgress();
    return()=>{cancelled=true;};
  },[animeId]);

  useEffect(()=>{
    try{
      const saved=Number(window.localStorage.getItem("kumoritv:playback-speed"));
      if([0.5,0.75,1,1.25,1.5,1.75,2].includes(saved))setPlaybackSpeed(saved);
    }catch{
      // Playback speed remains adjustable for this session.
    }finally{
      setPlaybackSpeedReady(true);
    }
  },[]);

  useEffect(()=>{
    if(!playbackSpeedReady)return;
    try{window.localStorage.setItem("kumoritv:playback-speed",String(playbackSpeed));}catch{
      // The selected speed remains active for this page session.
    }
  },[playbackSpeed,playbackSpeedReady]);

  useEffect(()=>{
    const video=videoRef.current;
    if(!video)return;
    const applySpeed=()=>{video.playbackRate=playbackSpeed;};
    applySpeed();
    video.addEventListener("loadedmetadata",applySpeed);
    return()=>video.removeEventListener("loadedmetadata",applySpeed);
  },[playbackSpeed,stream]);

  useEffect(()=>{
    let cancelled=false;
    const loadPreferredAudio=async()=>{
      let local:"sub"|"dub"="sub";
      try{
        const saved=window.localStorage.getItem("kumoritv:preferred-audio");
        if(saved==="sub"||saved==="dub")local=saved;
      }catch{
        // Server preference can still be loaded if browser storage is unavailable.
      }
      if(!cancelled)setAudio(local);
      try{
        const response=await fetch("/api/preferences",{cache:"no-store"});
        if(response.ok){
          const data=await response.json();
          if(!cancelled){
            if(data.preferredAudio==="sub"||data.preferredAudio==="dub"){
              setAudio(data.preferredAudio);
              try{window.localStorage.setItem("kumoritv:preferred-audio",data.preferredAudio);}catch{}
            }
            if(["auto","1080p","720p","480p","360p"].includes(data.preferredQuality)){
              setQuality(data.preferredQuality==="auto"?"best":data.preferredQuality);
            }
            if([0.5,0.75,1,1.25,1.5,1.75,2].includes(data.playbackSpeed)){
              setPlaybackSpeed(data.playbackSpeed);
              try{window.localStorage.setItem("kumoritv:playback-speed",String(data.playbackSpeed));}catch{}
            }
            if(typeof data.autoPlayNext==="boolean"){
              setAutoPlayNext(data.autoPlayNext);
              autoPlayNextRef.current=data.autoPlayNext;
            }
            if(data.subtitleSize==="small"||data.subtitleSize==="medium"||data.subtitleSize==="large"){
              setSubtitleSize(data.subtitleSize);
              try{window.localStorage.setItem("kumoritv:subtitle-size",data.subtitleSize);}catch{}
            }
            if(data.subtitleBackground==="dark"||data.subtitleBackground==="clear"){
              setSubtitleBackground(data.subtitleBackground);
              try{window.localStorage.setItem("kumoritv:subtitle-background",data.subtitleBackground);}catch{}
            }
          }
        }
      }catch{
        // Keep the browser-local preference when account lookup is unavailable.
      }finally{
        if(!cancelled)setAudioPreferenceReady(true);
      }
    };
    void loadPreferredAudio();
    return()=>{cancelled=true;};
  },[]);

  useEffect(()=>{
    if(!audioPreferenceReady)return;
    try {
      window.localStorage.setItem("kumoritv:preferred-audio",audio);
    } catch {
      // Audio selection remains functional without storage.
    }
  },[audio,audioPreferenceReady]);

  useEffect(()=>{
    try{
      const saved=window.localStorage.getItem("kumoritv:autoplay-next");
      if(saved==="false")setAutoPlayNext(false);
    }catch{
      // Auto-play remains available when browser storage is disabled.
    }finally{
      setAutoPlayPreferenceReady(true);
    }
  },[]);

  useEffect(()=>{
    try{
      const saved=Number(window.localStorage.getItem("kumoritv:outro-skip-seconds"));
      if(Number.isFinite(saved)&&saved>=15&&saved<=240)setOutroSkipSeconds(saved);
    }catch{
      // Outro skip remains configurable for this session.
    }
  },[]);

  useEffect(()=>{
    try{
      window.localStorage.setItem("kumoritv:outro-skip-seconds",String(outroSkipSeconds));
    }catch{
      // Storage may be unavailable in private browsing.
    }
  },[outroSkipSeconds]);

  useEffect(()=>{
    if(!autoPlayPreferenceReady)return;
    try{
      window.localStorage.setItem("kumoritv:autoplay-next",String(autoPlayNext));
    }catch{
      // The preference remains active for this page session.
    }
  },[autoPlayNext,autoPlayPreferenceReady]);

  useEffect(()=>{
    try{
      const size=window.localStorage.getItem("kumoritv:subtitle-size");
      if(size==="small"||size==="medium"||size==="large")setSubtitleSize(size);
      const background=window.localStorage.getItem("kumoritv:subtitle-background");
      if(background==="dark"||background==="clear")setSubtitleBackground(background);
    }catch{
      // Subtitle styling remains available for this session.
    }
  },[]);

  useEffect(()=>{
    try{
      window.localStorage.setItem("kumoritv:subtitle-size",subtitleSize);
      window.localStorage.setItem("kumoritv:subtitle-background",subtitleBackground);
    }catch{
      // Preferences remain active for this page session.
    }
  },[subtitleSize,subtitleBackground]);

  const episodes=useMemo(()=>{
    const found=new Set<number>();
    for(const source of Object.values(data??{}))for(const item of source.episodes?.[audio]??[])if(Number.isFinite(item.number)&&item.number>0)found.add(item.number);
    return [...found].sort((a,b)=>a-b);
  },[data,audio]);

  useEffect(()=>{
    if(!progressReady||!episodes.length||!savedProgress)return;
    if(episodes.includes(savedProgress.episode))setEpisode(savedProgress.episode);
  },[episodes,progressReady,savedProgress]);

  async function play(episodeNumber=episode){
    setResolving(true);setStream(null);setStreamError("");setPlayerState("idle");setPlaybackTime(0);
    try{
      const response=await fetch(`/api/anime/${animeId}/stream?episode=${episodeNumber}&audio=${audio}&quality=${quality}`);
      const json=await response.json();
      if(!response.ok)throw new Error(json.error||"No playable stream was found.");
      if(!json.proxied_master_url&&!json.master_url)throw new Error("No HLS playlist was returned.");
      setPlayerState("attaching");
      setStream(json);
    }catch(e){setStreamError(e instanceof Error?e.message:"Stream resolution failed.");}
    finally{setResolving(false);}
  }

  useEffect(()=>{
    const video=videoRef.current;
    const source=stream?.proxied_master_url||stream?.master_url;
    if(!video||!source)return;
    const activeVideo:HTMLVideoElement=video;
    const activeSource:string=source;
    let hls:import("hls.js").default|undefined;
    setSubtitleTracks([]);
    setSelectedSubtitleTrack(-1);
    let cancelled=false;
    let networkRetries=0;
    let mediaRetries=0;
    const onNativeError=()=>{
      if(!cancelled){
        setPlayerState("ready");
        setStreamError("This stream link may have expired or become unavailable. Refresh playback to request a fresh link, or try another quality.");
      }
    };
    const onWaiting=()=>{if(!cancelled)setPlayerState("waiting");};
    const onPlaying=()=>{if(!cancelled){setPlayerState("playing");setStreamError("");}};
    const onCanPlay=()=>{if(!cancelled)setPlayerState("ready");};
    const onLoadStart=()=>{if(!cancelled)setPlayerState("attaching");};
    const readNativeSubtitleTracks=()=>{
      if(cancelled)return;
      const tracks=Array.from(activeVideo.textTracks);
      const externalTracks=Array.from(activeVideo.querySelectorAll("track")).map((element)=>element.track);
      const available=tracks.map((track,id)=>({id,label:track.label||track.language||"Subtitle "+(id+1),language:track.language||"",isDefault:track.mode==="showing",external:externalTracks.includes(track)}));
      setSubtitleTracks(available);
      const active=tracks.findIndex((track)=>track.mode==="showing");
      if(active>=0)setSelectedSubtitleTrack(active);
    };
    const onNativeTextTrackAdded=()=>readNativeSubtitleTracks();
    const onTimeUpdate=()=>{
      if(cancelled)return;
      const seconds=activeVideo.currentTime;
      setPlaybackTime(seconds);
      if(!Number.isFinite(seconds)||seconds<0||activeVideo.paused)return;
      if(Date.now()-lastProgressSaveRef.current<5000)return;
      lastProgressSaveRef.current=Date.now();
      const progress={episode,seconds,updatedAt:Date.now()};
      latestProgressRef.current=progress;
      setSavedProgress(progress);
      try{window.localStorage.setItem(`kumoritv:watch-progress:${animeId}`,JSON.stringify(progress));}catch{
        // Browser-local persistence is optional.
      }
      void fetch("/api/watch-progress",{
        method:"POST",
        headers:{"content-type":"application/json"},
        body:JSON.stringify({anilistId:animeId,...progress}),
        keepalive:true
      }).catch(()=>{ /* Local progress remains available offline. */ });
    };
    const onPause=()=>{
      const seconds=activeVideo.currentTime;
      if(!Number.isFinite(seconds)||seconds<5||!Number.isFinite(activeVideo.duration)||seconds>=activeVideo.duration-5)return;
      const progress={episode,seconds,updatedAt:Date.now()};
      latestProgressRef.current=progress;
      setSavedProgress(progress);
      try{window.localStorage.setItem(`kumoritv:watch-progress:${animeId}`,JSON.stringify(progress));}catch{}
      void fetch("/api/watch-progress",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({anilistId:animeId,...progress}),keepalive:true}).catch(()=>{});
    };
    const onLoadedMetadata=()=>{
      if(cancelled)return;
      const resumeAt=pendingResumeRef.current;
      if(resumeAt===null)return;
      pendingResumeRef.current=null;
      if(Number.isFinite(activeVideo.duration)&&resumeAt<activeVideo.duration-10){
        activeVideo.currentTime=resumeAt;
        setPlaybackTime(resumeAt);
      }
    };
    const onEnded=()=>{
      try{window.localStorage.removeItem(`kumoritv:watch-progress:${animeId}`);}catch{
        // Episode completion must not depend on browser storage.
      }
      setSavedProgress(null);
      void fetch(`/api/watch-progress?anilistId=${animeId}`,{method:"DELETE"}).catch(()=>{});
      const upcoming=nextEpisodeRef.current;
      if(!cancelled&&autoPlayNextRef.current&&upcoming!==undefined){
        setEpisode(upcoming);
        void play(upcoming);
      }
    };
    activeVideo.addEventListener("error",onNativeError);
    activeVideo.addEventListener("waiting",onWaiting);
    activeVideo.addEventListener("stalled",onWaiting);
    activeVideo.addEventListener("playing",onPlaying);
    activeVideo.addEventListener("canplay",onCanPlay);
    activeVideo.addEventListener("loadedmetadata",onCanPlay);
    activeVideo.addEventListener("loadstart",onLoadStart);
    activeVideo.addEventListener("ended",onEnded);
    activeVideo.addEventListener("pause",onPause);
    activeVideo.addEventListener("timeupdate",onTimeUpdate);
    activeVideo.addEventListener("loadedmetadata",onLoadedMetadata);
    activeVideo.addEventListener("loadedmetadata",readNativeSubtitleTracks);
    activeVideo.textTracks.addEventListener("addtrack",onNativeTextTrackAdded);
    async function attach(){
      try{
        const isDirectMedia=stream?.type==="mp4" || /\.(mp4|webm)(?:$|[?#])/i.test(activeSource);
        if(isDirectMedia){
          activeVideo.src=activeSource;
          activeVideo.load();
          return;
        }
        const nativeMimeTypes=["application/vnd.apple.mpegurl","application/x-mpegURL","audio/mpegurl"];
        const canUseNativeHls=nativeMimeTypes.some((mime)=>activeVideo.canPlayType(mime)!=="");
        if(canUseNativeHls){
          activeVideo.src=activeSource;
          activeVideo.load();
          return;
        }
        let Hls:typeof import("hls.js").default;
        try{
          Hls=(await import("hls.js")).default;
        }catch{
          if(cancelled)return;
          setPlayerState("ready");
          setStreamError("The HLS playback engine could not be loaded, and native HLS is unavailable in this browser.");
          return;
        }
        if(cancelled)return;
        if(!Hls.isSupported()){
          setPlayerState("ready");
          setStreamError("Neither native HLS nor the HLS playback engine is supported by this browser.");
          return;
        }
        hls=new Hls({
          enableWorker:true,
          backBufferLength:30,
          maxBufferLength:30,
          maxMaxBufferLength:60,
          manifestLoadingTimeOut:15000,
          levelLoadingTimeOut:15000,
          fragLoadingTimeOut:20000,
          manifestLoadingMaxRetry:2,
          levelLoadingMaxRetry:2,
          fragLoadingMaxRetry:3,
          manifestLoadingRetryDelay:1000,
          levelLoadingRetryDelay:1000,
          fragLoadingRetryDelay:1000,
        });
        hlsRef.current=hls;
        hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED,(_event,data)=>{
          if(cancelled)return;
          const available=data.subtitleTracks.map((track)=>({
            id:track.id,
            label:track.name||track.lang||"Subtitle "+(track.id+1),
            language:track.lang||"",
            isDefault:Boolean(track.default)
          }));
          setSubtitleTracks(available);
          const preferred=available.find((track)=>track.isDefault);
          if(preferred){
            setSelectedSubtitleTrack(preferred.id);
            if(hls)hls.subtitleTrack=preferred.id;
          }
        });
        hls.on(Hls.Events.SUBTITLE_TRACK_SWITCH,(_event,data)=>{
          if(!cancelled)setSelectedSubtitleTrack(data.id);
        });
        hls.on(Hls.Events.ERROR,(_event,data)=>{
          if(cancelled||!data.fatal)return;
          if(data.type===Hls.ErrorTypes.NETWORK_ERROR&&networkRetries<2){
            networkRetries+=1;
            hls?.startLoad();
            return;
          }
          if(data.type===Hls.ErrorTypes.MEDIA_ERROR&&mediaRetries<2){
            mediaRetries+=1;
            hls?.recoverMediaError();
            return;
          }
          setPlayerState("ready");
          setStreamError("The stream could not be recovered and its link may have expired. Refresh playback to request a fresh link, or try another quality.");
        });
        hls.loadSource(activeSource);
        hls.attachMedia(activeVideo);
      }catch{
        if(!cancelled){setPlayerState("ready");setStreamError("The playback engine could not start. Please try again.");}
      }
    }
    void attach();
    return()=>{
      cancelled=true;
      activeVideo.removeEventListener("error",onNativeError);
      activeVideo.removeEventListener("waiting",onWaiting);
      activeVideo.removeEventListener("stalled",onWaiting);
      activeVideo.removeEventListener("playing",onPlaying);
      activeVideo.removeEventListener("canplay",onCanPlay);
      activeVideo.removeEventListener("loadedmetadata",onCanPlay);
      activeVideo.removeEventListener("loadstart",onLoadStart);
      activeVideo.removeEventListener("ended",onEnded);
      activeVideo.removeEventListener("pause",onPause);
      activeVideo.removeEventListener("timeupdate",onTimeUpdate);
      activeVideo.removeEventListener("loadedmetadata",onLoadedMetadata);
      activeVideo.removeEventListener("loadedmetadata",readNativeSubtitleTracks);
      activeVideo.textTracks.removeEventListener("addtrack",onNativeTextTrackAdded);
      if(hlsRef.current===hls)hlsRef.current=null;
      hls?.destroy();
      activeVideo.pause();
      activeVideo.removeAttribute("src");
      activeVideo.load();
    };
  },[stream,episode,animeId]);

  const previousEpisode=[...episodes].reverse().find((number)=>number<episode);
  const nextEpisode=episodes.find((number)=>number>episode);
  nextEpisodeRef.current=nextEpisode;
  autoPlayNextRef.current=autoPlayNext;
  const availableProviders=Object.entries(data??{}).filter(([,provider])=>(provider.episodes?.[audio]?.length??0)>0);
  const providers=availableProviders.length;
  const providerLabel=(name:string)=>name.replace(/[._-]+/g," ").replace(/\b\w/g,(letter)=>letter.toUpperCase());
  return <section className="watch-panel glass" id="episodes">
    <div className="watch-heading"><div><div className="eyebrow">READY WHEN YOU ARE</div><h2>Episodes & playback</h2><p className="sub">Choose an episode and audio track to check availability.</p></div><button className="watch-refresh" onClick={()=>void loadEpisodes()} disabled={loading} aria-label="Refresh episodes"><RefreshCw size={16}/></button></div>
    <div className="watch-layout">
      <div className="episode-controls">
        <div className="audio-track-control">
          <span className="audio-track-label">AUDIO TRACK</span>
          <div className="audio-tabs" role="group" aria-label="Select audio language">
            <button type="button" className={audio==="sub"?"selected":""} aria-pressed={audio==="sub"} onClick={()=>{if(audio!=="sub"){setAudio("sub");setStream(null);setStreamError("");}}}>Japanese · Sub</button>
            <button type="button" className={audio==="dub"?"selected":""} aria-pressed={audio==="dub"} onClick={()=>{if(audio!=="dub"){setAudio("dub");setStream(null);setStreamError("");}}}>English · Dub</button>
          </div>
          <p className="audio-track-hint">Your selection is remembered on this device.</p>
        <label className="quality-control"><span>VIDEO QUALITY</span><select value={quality} onChange={(event)=>{setQuality(event.target.value as typeof quality);setStream(null);setStreamError("");}} aria-label="Preferred video quality"><option value="best">Auto · Best available</option><option value="1080p">1080p · Full HD</option><option value="720p">720p · HD</option><option value="480p">480p · SD</option><option value="360p">360p · Data saver</option></select></label>
        </div>
        {loading?<p className="watch-message"><LoaderCircle className="spin" size={16}/> Finding episodes…</p>:error?<p className="watch-error"><AlertCircle size={16}/>{error}</p>:<><p className="watch-caption">{providers} source providers · {episodes.length} episodes listed</p>{availableProviders.length>0&&<div className="episode-sources" aria-label={`Available ${audio} sources`}>{availableProviders.map(([name,provider])=><span key={name} title={provider.meta?.title||name}>{providerLabel(name)} · {provider.episodes?.[audio]?.length??0}</span>)}</div>}{episodes.length?<div className="episode-grid">{episodes.map(n=><button key={n} className={episode===n?"episode-button selected":"episode-button"} onClick={()=>{setEpisode(n);setStream(null);}}>{n}</button>)}</div>:<p className="watch-message">No {audio} episodes found for this title.</p>}</>}
        <label className="intro-skip-setting"><span>SKIP INTRO AT</span><select value={introSkipSeconds} onChange={(event)=>setIntroSkipSeconds(Number(event.target.value))} aria-label="Intro skip position"><option value={60}>1:00</option><option value={75}>1:15</option><option value={90}>1:30</option><option value={105}>1:45</option><option value={120}>2:00</option><option value={150}>2:30</option><option value={180}>3:00</option><option value={240}>4:00</option><option value={300}>5:00</option></select></label>
        <label className="intro-skip-setting"><span>SKIP OUTRO WHEN LEFT</span><select value={outroSkipSeconds} onChange={(event)=>setOutroSkipSeconds(Number(event.target.value))} aria-label="Outro skip threshold"><option value={30}>0:30</option><option value={45}>0:45</option><option value={60}>1:00</option><option value={75}>1:15</option><option value={90}>1:30</option><option value={120}>2:00</option><option value={150}>2:30</option><option value={180}>3:00</option><option value={240}>4:00</option></select></label>
        <label className="autoplay-toggle"><input type="checkbox" checked={autoPlayNext} onChange={(event)=>setAutoPlayNext(event.target.checked)}/><span>Auto-play next episode</span></label>
        {savedProgress&&savedProgress.seconds>=10&&episodes.includes(savedProgress.episode)&&<div className="resume-progress"><span>CONTINUE WATCHING · EPISODE {savedProgress.episode} · {formatPlaybackTime(savedProgress.seconds)}</span><button type="button" className="btn resume-play" disabled={resolving} onClick={()=>{setEpisode(savedProgress.episode);pendingResumeRef.current=savedProgress.seconds;void play(savedProgress.episode);}}>Resume episode</button></div>}
        <div className="watch-actions"><button type="button" className="btn watch-previous" disabled={resolving||!previousEpisode} onClick={()=>{if(previousEpisode){setEpisode(previousEpisode);void play(previousEpisode);}}} aria-label={previousEpisode?`Play previous episode, episode ${previousEpisode}`:"No previous episode available"}><span aria-hidden="true">←</span> Previous episode</button><button className="btn primary watch-play" disabled={resolving||loading||!episodes.includes(episode)} onClick={()=>void play()}>{resolving?<LoaderCircle className="spin" size={15}/>:<Play size={15} fill="currentColor"/>}{resolving?"Finding a stream…":`Play episode ${episode}`}</button><button type="button" className="btn watch-next" disabled={resolving||!nextEpisode} onClick={()=>{if(nextEpisode){setEpisode(nextEpisode);void play(nextEpisode);}}} aria-label={nextEpisode?`Play next episode, episode ${nextEpisode}`:"No next episode available"}>Next episode <span aria-hidden="true">→</span></button></div>
        {streamError&&<p className="watch-error"><AlertCircle size={16}/>{streamError}</p>}
      </div>
      <div className="player-wrap">{stream?<><div className="player-stage" ref={playerStageRef}><video ref={videoRef} controls playsInline preload="metadata" className="kumori-player" data-subtitle-size={subtitleSize} data-subtitle-background={subtitleBackground}>{stream.subtitles?.map((track,index)=><track key={track.url+index} kind="subtitles" src={track.url} label={track.label} srcLang={track.srclang||"und"} default={track.default}/>)}</video><label className="player-speed-control"><span>SPEED</span><select value={playbackSpeed} onChange={(event)=>{const speed=Number(event.target.value);setPlaybackSpeed(speed);if(videoRef.current)videoRef.current.playbackRate=speed;}} aria-label="Playback speed"><option value={0.5}>0.5×</option><option value={0.75}>0.75×</option><option value={1}>Normal</option><option value={1.25}>1.25×</option><option value={1.5}>1.5×</option><option value={1.75}>1.75×</option><option value={2}>2×</option></select></label><button type="button" className="player-pip-button" onClick={()=>void togglePictureInPicture()} aria-label={isPictureInPicture?"Exit picture-in-picture":"Enter picture-in-picture"} aria-pressed={isPictureInPicture} title={isPictureInPicture?"Exit picture-in-picture":"Picture-in-picture"}><PictureInPicture2 size={17}/></button><button type="button" className="player-fullscreen-button" onClick={()=>void toggleFullscreen()} aria-label={isFullscreen?"Exit fullscreen":"Enter fullscreen"} aria-pressed={isFullscreen} title={isFullscreen?"Exit fullscreen":"Enter fullscreen"}><span>{isFullscreen?<Minimize2 size={17}/>:<Maximize2 size={17}/>}</span></button>{subtitleTracks.length>0&&<label className="subtitle-track-control"><span>SUBTITLES</span><select value={selectedSubtitleTrack} onChange={(event)=>{const id=Number(event.target.value);setSelectedSubtitleTrack(id);const selected=subtitleTracks.find((track)=>track.id===id);if(selected?.external||!hlsRef.current){if(videoRef.current)Array.from(videoRef.current.textTracks).forEach((track,index)=>{track.mode=index===id?"showing":"disabled";});}else if(hlsRef.current){hlsRef.current.subtitleTrack=id;}}} aria-label="Subtitle language"><option value={-1}>Off</option>{subtitleTracks.map((track)=><option key={track.id} value={track.id}>{track.label}{track.language&&track.label.toLowerCase()!==track.language.toLowerCase()?" · "+track.language:""}</option>)}</select></label>}{subtitleTracks.length>0&&<div className="subtitle-style-controls"><label><span>TEXT SIZE</span><select value={subtitleSize} onChange={(event)=>setSubtitleSize(event.target.value as "small"|"medium"|"large")} aria-label="Subtitle text size"><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select></label><label><span>CAPTION BACKGROUND</span><select value={subtitleBackground} onChange={(event)=>setSubtitleBackground(event.target.value as "dark"|"clear")} aria-label="Subtitle background"><option value="dark">Dark</option><option value="clear">Transparent</option></select></label></div>}{playerState==="playing"&&typeof videoRef.current?.duration==="number"&&Number.isFinite(videoRef.current.duration)&&videoRef.current.duration>0&&videoRef.current.duration-playbackTime<=outroSkipSeconds&&videoRef.current.duration-playbackTime>1&&<button type="button" className="skip-intro-button skip-outro-button" onClick={()=>{const video=videoRef.current;if(video&&Number.isFinite(video.duration)){video.currentTime=Math.max(0,video.duration-0.25);setPlaybackTime(video.currentTime);}}}>Skip outro <span aria-hidden="true">»</span></button>}{playerState==="playing"&&playbackTime<introSkipSeconds&&typeof videoRef.current?.duration==="number"&&Number.isFinite(videoRef.current.duration)&&videoRef.current.duration>introSkipSeconds&&<button type="button" className="skip-intro-button" onClick={()=>{const video=videoRef.current;if(video){video.currentTime=introSkipSeconds;setPlaybackTime(introSkipSeconds);}}}>Skip intro <span aria-hidden="true">»</span></button>}{(playerState==="attaching"||playerState==="waiting")&&!streamError&&<div className="player-status" role="status" aria-live="polite"><LoaderCircle className="spin" size={20}/><span>{playerState==="attaching"?"Preparing video…":"Buffering stream…"}</span></div>}{streamError&&<div className="player-failure" role="alert"><AlertCircle size={20}/><strong>Playback interrupted</strong><span>{streamError}</span><button type="button" className="btn primary" onClick={()=>void play()} disabled={resolving}>{resolving?"Refreshing…":"Refresh stream"}</button></div>}</div><div className="player-meta">{stream.provider||"Stream"} · {stream.quality_selected||"Auto quality"}{playerState==="playing"&&<span className="player-live-state"> · Playing</span>}</div></>:<div className="player-empty"><div className="player-play"><Play size={25} fill="currentColor"/></div><strong>Your next episode goes here</strong><span>Pick an episode, then press play.</span></div>}</div>
    </div>
  </section>;
}
