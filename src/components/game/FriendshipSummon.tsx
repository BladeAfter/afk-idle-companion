import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Check, Heart, History, Info, LoaderCircle, Search, Send, UserMinus, UserPlus, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
import { friendship, type FriendPlayer, type FriendshipResponse } from "@/lib/friendship.functions";
import { FRIEND_LIMIT, FRIEND_ODDS, friendshipCost } from "@/game/core/friendship";
import { flushCloudEconomy, replaceGame, useGame, type GameState } from "@/game/core/store";
import { heroById, type HeroDef } from "@/game/heroes";
import { compact } from "@/lib/format";
import sanctuary from "@/assets/summon/friendship-sanctuary.png.asset.json";
import { SummonResult } from "./SummonResult";
import "@/styles/friendship.css";

export function FriendshipSummon({ onSelect }: { onSelect: (type: "basic" | "heroic")=>void }) {
  const {t,locale}=useI18n();const g=useGame();const call=useServerFn(friendship);
  const [data,setData]=useState<FriendshipResponse|null>(null);const [searchData,setSearchData]=useState<FriendshipResponse|null>(null);
  const [modal,setModal]=useState<"friends"|"info"|null>(null);const [tab,setTab]=useState<"friends"|"requests"|"search">("friends");
  const [search,setSearch]=useState("");const [busy,setBusy]=useState(false);const lock=useRef(false);
  const [message,setMessage]=useState("");const [skip,setSkip]=useState(false);const [casting,setCasting]=useState(false);
  const [heroes,setHeroes]=useState<HeroDef[]|null>(null);const pending=useRef<HeroDef[]|null>(null);const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const requestId=useRef<{count:1|10|100;id:string}|null>(null);
  const run=async(action:"list"|"search"|"request"|"accept"|"decline"|"cancel"|"remove"|"send"|"send_all"|"collect_all",target?:number)=>{
    if(lock.current)return;const initData=window.Telegram?.WebApp?.initData;
    if(!initData){setMessage(t("friend.telegram"));return;}
    lock.current=true;setBusy(true);setMessage("");
    try{
      const result=await call({data:{initData,action,...(target===undefined?{}:{target}),...(action==="search"?{search}:{})}});
      if(result.error){setMessage(t(`friend.error.${result.error}`));return;}
      if(action==="search")setSearchData(result);else setData(result);
      if(action!=="list" && action!=="search")setMessage(t("friend.done"));
    }catch{setMessage(t("friend.error.unavailable"));}finally{lock.current=false;setBusy(false);}
  };
  useEffect(()=>{
    void run("list");
    let day=new Date().toISOString().slice(0,10);
    const renewal=setInterval(()=>{const current=new Date().toISOString().slice(0,10);if(current!==day&&!lock.current){day=current;void run("list");}},1000);
    return()=>{clearInterval(renewal);if(timer.current)clearTimeout(timer.current);};
  },[]);
  const reveal=(list:HeroDef[])=>{pending.current=null;setCasting(false);setHeroes(list);};
  const summon=async(count:1|10|100)=>{
    if(lock.current||casting)return;const initData=window.Telegram?.WebApp?.initData;
    if(!initData){setMessage(t("friend.telegram"));return;}
    if((data?.hearts??0)<friendshipCost(count)){setMessage(t("friend.error.balance"));return;}
    lock.current=true;setBusy(true);setMessage("");
    if(!requestId.current || requestId.current.count!==count)requestId.current={count,id:crypto.randomUUID()};
    try{
      await flushCloudEconomy();
      const result=await call({data:{initData,action:"summon",count,requestId:requestId.current.id}});
      if(result.error){setMessage(t(`friend.error.${result.error}`));if(result.error!=="unavailable")requestId.current=null;return;}
      if(result.stateJson)replaceGame(JSON.parse(result.stateJson) as Partial<GameState>);
      setData(previous=>previous?{...previous,hearts:result.hearts}:result);requestId.current=null;
      const list=result.heroes.map(heroById).filter((hero):hero is HeroDef=>!!hero);
      if(skip)reveal(list);else{pending.current=list;setCasting(true);timer.current=setTimeout(()=>reveal(list),1400);}
    }catch{setMessage(t("friend.error.unavailable"));}finally{lock.current=false;setBusy(false);}
  };
  const toggleSkip=()=>{setSkip(value=>!value);if(pending.current){if(timer.current)clearTimeout(timer.current);reveal(pending.current);}};
  const player=(row:FriendPlayer,kind:"friend"|"incoming"|"outgoing"|"search")=><article className="friend-player" key={row.id}>
    <img src={row.avatar} alt=""/><div><b>{row.name}</b><small>ID {row.id} · {t("temple.lv")}{row.level} · {t("friend.power",{n:compact(row.power)})}</small><small>{t("friend.active",{date:new Date(row.lastActive).toLocaleString(locale,{dateStyle:"short",timeStyle:"short"})})}</small></div>
    <div className="friend-player-actions">
      {kind==="friend"?<><Button size="icon" variant="ghost" disabled={busy||row.sent} title={t("friend.send")} aria-label={t("friend.send")} onClick={()=>void run("send",row.id)}>{row.sent?<Check/>:<Heart/>}</Button><Button size="icon" variant="ghost" disabled={busy} title={t("friend.remove")} aria-label={t("friend.remove")} onClick={()=>{if(window.confirm(t("friend.remove_confirm",{name:row.name})))void run("remove",row.id);}}><UserMinus/></Button></>:kind==="incoming"?<><Button size="icon" variant="ghost" disabled={busy} title={t("friend.accept")} aria-label={t("friend.accept")} onClick={()=>void run("accept",row.id)}><Check/></Button><Button size="icon" variant="ghost" disabled={busy} title={t("friend.decline")} aria-label={t("friend.decline")} onClick={()=>void run("decline",row.id)}><X/></Button></>:kind==="outgoing"?<Button size="icon" variant="ghost" disabled={busy} title={t("friend.cancel")} aria-label={t("friend.cancel")} onClick={()=>void run("cancel",row.id)}><X/></Button>:<Button size="icon" variant="ghost" disabled={busy} title={t("friend.add")} aria-label={t("friend.add")} onClick={()=>void run("request",row.id)}><UserPlus/></Button>}
    </div>
  </article>;
  if(heroes?.length)return <div className="friend-result"><SummonResult heroes={heroes} ascensions={g.ascend} starAscensions={g.starAscend} onConfirm={()=>{setHeroes(null);void run("list");}}/></div>;
  return <div className="reference-viewport"><main className={`reference-stage friend-stage ${casting?"is-casting":""}`} aria-label={t("summon.friend")}>
    <img src={sanctuary.url} alt="" className="friend-scene"/>
    <header className="friend-heading"><Link to="/" aria-label={t("common.back_home")}><ArrowLeft/></Link><h1>Idle Multiverse</h1><Button size="icon" variant="ghost" title={t("summon.info")} aria-label={t("summon.info")} onClick={()=>setModal("info")}><Info/></Button></header>
    <div className="friend-balance"><Heart/><strong>{(data?.hearts??0).toLocaleString(locale)}</strong><span>{t("friend.hearts")}</span><Button size="icon" variant="ghost" title={t("friend.friends")} aria-label={t("friend.friends")} onClick={()=>{setModal("friends");void run("list");}}><Users/></Button></div>
    <nav className="friend-modes"><Button variant="ghost" onClick={()=>onSelect("basic")}>{t("summon.basic_short")}</Button><Button variant="ghost" onClick={()=>onSelect("heroic")}>{t("summon.heroic_short")}</Button><Button variant="ghost" aria-pressed className="is-active">{t("summon.friend_short")}</Button></nav>
    <div className="friend-casting-light" aria-hidden/>
    <footer className="friend-controls"><label className="friend-skip"><input type="checkbox" checked={skip} onChange={toggleSkip}/>{t("summon.skip")}</label><div className="friend-pulls">{([1,10,100] as const).map(count=><Button key={count} disabled={busy||casting} onClick={()=>void summon(count)}><strong>{t(count===1?"summon.summon":"summon.summon_n",{n:count})}</strong><span><Heart/>{friendshipCost(count).toLocaleString(locale)}</span></Button>)}</div><p role="status">{message}</p></footer>
    <Dialog.Root open={modal!==null} onOpenChange={open=>{if(!open)setModal(null);}}><Dialog.Portal><Dialog.Overlay className="friend-overlay"/><Dialog.Content className="friend-dialog" aria-describedby={undefined}>
      <header><Dialog.Title>{t(modal==="friends"?"friend.friends":"friend.info")}</Dialog.Title><Dialog.Close asChild><Button size="icon" variant="ghost" aria-label={t("pf.close")}><X/></Button></Dialog.Close></header>
      {modal==="info"?<div className="friend-info"><h3>{t("friend.odds")}</h3>{FRIEND_ODDS.map(entry=><p key={entry.rarity}><b>{entry.rarity.toUpperCase()}</b><strong>{entry.chance}%</strong></p>)}<p>{t("friend.rules")}</p><h3><History/>{t("friend.history")}</h3>{data?.history.map((row,index)=><p key={index}><span>{row.count} × · {row.cost.toLocaleString(locale)} <Heart/></span><time>{new Date(row.at).toLocaleDateString(locale)}</time></p>)}</div>:<>
      <nav className="friend-tabs">{(["friends","requests","search"] as const).map(value=><Button variant="ghost" key={value} aria-pressed={tab===value} onClick={()=>{setTab(value);if(value!=="search")void run("list");}}>{t(`friend.${value}`)}{value==="friends"?` ${data?.players.length??0}/${FRIEND_LIMIT}`:value==="requests"?` ${data?.incoming.length??0}`:""}</Button>)}</nav>
      {tab==="search"&&<form className="friend-search" onSubmit={event=>{event.preventDefault();void run("search");}}><input value={search} maxLength={64} onChange={event=>setSearch(event.target.value)} aria-label={t("friend.search_placeholder")} placeholder={t("friend.search_placeholder")}/><Button size="icon" type="submit" disabled={busy} aria-label={t("friend.search")}><Search/></Button></form>}
      <div className="friend-list">{busy&&<LoaderCircle className="friend-spinner"/>}{tab==="friends"?data?.players.map(row=>player(row,"friend")):tab==="requests"?<>{data?.incoming.map(row=>player(row,"incoming"))}{data?.outgoing.map(row=>player(row,"outgoing"))}</>:searchData?.players.map(row=>player(row,"search"))}{!busy&&(tab==="friends"?!data?.players.length:tab==="requests"?!data?.incoming.length&&!data?.outgoing.length:searchData&&!searchData.players.length)&&<p>{t("friend.empty")}</p>}</div>
      <footer><small>{t("friend.daily",{n:data?.collected??0})}</small><div><Button disabled={busy||!data?.players.some(row=>!row.sent)} onClick={()=>void run("send_all")}><Send/>{t("friend.send_all")}</Button><Button disabled={busy||!data?.pending} onClick={()=>void run("collect_all")}><Heart/>{t("friend.collect_all")} {data?.pending||""}</Button></div><p role="status">{message}</p></footer></>}
    </Dialog.Content></Dialog.Portal></Dialog.Root>
  </main></div>;
}