import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { verifyInitData } from "./telegram.server";
import { clientGameSnapshot } from "./economy-policy";
import { ALL_HEROES, heroById, power } from "@/game/heroes";
import { applyProgress, type Equip, type SkillLv } from "@/game/core/progression";
import { currentStars } from "@/game/core/stars";
import { friendshipPick } from "@/game/core/friendship";
import { effectiveVipLevel } from "@/game/core/vip";

const input = z.object({ initData: z.string().min(1).max(4096), action: z.enum(["list","search","request","accept","decline","cancel","remove","send","send_all","collect_all","summon"]), target: z.number().int().positive().optional(), search: z.string().max(64).optional(), count: z.union([z.literal(1),z.literal(10),z.literal(100)]).optional(), requestId: z.string().uuid().optional() });
export interface FriendPlayer { id: number; name: string; level: number; vip: number; power: number; avatar: string; avatarHero: string; lastActive: string; sent: boolean }
export interface FriendshipResponse { error: string; hearts: number; collected: number; pending: number; players: FriendPlayer[]; incoming: FriendPlayer[]; outgoing: FriendPlayer[]; heroes: string[]; stateJson: string; amount: number; history: { count: number; cost: number; at: string }[] }
const empty = (): FriendshipResponse => ({error:"",hearts:0,collected:0,pending:0,players:[],incoming:[],outgoing:[],heroes:[],stateJson:"",amount:0,history:[]});

export const friendship = createServerFn({ method: "POST" }).inputValidator(data=>input.parse(data)).handler(async ({ data }): Promise<FriendshipResponse> => {
  const out=empty();
  const token=process.env["TELEGRAM_BOT_TOKEN"];
  if (!token) return {...out,error:"unavailable"};
  const user=await verifyInitData(data.initData,token);
  if (!user) return {...out,error:"session"};
  const { supabaseAdmin: db }=await import("@/integrations/supabase/client.server");
  try {
    if (data.action==="summon") {
      if (!data.count || !data.requestId) return {...out,error:"invalid"};
      const random=()=> (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / 4294967296;
      const ids=Array.from({length:data.count},()=>friendshipPick(random).id);
      const {data:result,error}=await db.rpc("friendship_summon",{p_user:user.id,p_request:data.requestId,p_count:data.count,p_heroes:ids});
      if(error) return {...out,error:error.message.includes("Not enough hearts")?"balance":"unavailable"};
      if(!result || typeof result!=="object" || Array.isArray(result)) return {...out,error:"unavailable"};
      const value=result as Record<string,unknown>;
      out.hearts=Number(value["hearts"]??0);
      out.heroes=Array.isArray(value["heroes"])?value["heroes"].filter((id):id is string=>typeof id==="string"):[];
      const save=value["data"];
      if(save && typeof save==="object" && !Array.isArray(save)) out.stateJson=JSON.stringify(clientGameSnapshot(save as Record<string,unknown>));
      return out;
    }
    if(data.action!=="list" && data.action!=="search") {
      const {data:result,error}=await db.rpc("friendship_action",{p_user:user.id,p_action:data.action,...(data.target===undefined?{}:{p_target:data.target})});
      if(error) {
        const mappings:[[string,string],...[string,string][]]=[["Friend limit","limit"],["Request limit","requests"],["Self friendship","self"],["Already friends","already"],["Player not found","not_found"],["Request not found","not_found"],["Not friends","not_found"]];
        return {...out,error:mappings.find(([text])=>error.message.includes(text))?.[1]??"unavailable"};
      }
      if(result && typeof result==="object" && !Array.isArray(result)) out.amount=Number((result as Record<string,unknown>)["amount"]??0);
    }
    const day=new Date().toISOString().slice(0,10);
    const [wallet,links,requests,sent,gifts,history]=await Promise.all([
      db.from("friendship_wallets").select("hearts,collected_day,collected_today").eq("telegram_id",user.id).maybeSingle(),
      db.from("friendships").select("low_id,high_id").or(`low_id.eq.${user.id},high_id.eq.${user.id}`).limit(30),
      db.from("friend_requests").select("sender_id,receiver_id").or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`).order("created_at",{ascending:false}).limit(100),
      db.from("friendship_gifts").select("receiver_id").eq("sender_id",user.id).eq("day",day).limit(30),
      db.from("friendship_gifts").select("sender_id").eq("receiver_id",user.id).eq("day",day).eq("claimed",false).limit(30),
      db.from("friendship_summons").select("count,cost,created_at").eq("telegram_id",user.id).order("created_at",{ascending:false}).limit(10),
    ]);
    if([wallet,links,requests,sent,gifts,history].some(x=>x.error)) return {...out,error:"unavailable"};
    out.hearts=Number(wallet.data?.hearts??0);out.collected=wallet.data?.collected_day===day?wallet.data.collected_today:0;out.pending=Math.min(300-out.collected,(gifts.data?.length??0)*10);
    out.history=(history.data??[]).map(row=>({count:row.count,cost:row.cost,at:row.created_at}));
    const friendIds=(links.data??[]).map(row=>row.low_id===user.id?row.high_id:row.low_id);
    const incomingIds=(requests.data??[]).filter(row=>row.receiver_id===user.id).map(row=>row.sender_id);
    const outgoingIds=(requests.data??[]).filter(row=>row.sender_id===user.id).map(row=>row.receiver_id);
    let query=db.from("game_saves").select("telegram_id,player_name,data,updated_at").neq("telegram_id",user.id).order("updated_at",{ascending:false}).limit(30);
    if(data.action==="search") {
      const term=(data.search??"").trim();if(!term)return out;
      query=/^\d+$/.test(term)?query.eq("telegram_id",Number(term)):query.ilike("player_name",`%${term.replace(/[%_\\]/g,"")}%`);
    } else {
      const ids=[...new Set([...friendIds,...incomingIds,...outgoingIds])];if(!ids.length)return out;
      query=query.in("telegram_id",ids).limit(100);
    }
    const {data:rows,error}=await query;if(error)return {...out,error:"unavailable"};
    const players=(rows??[]).map(row=>{
      const save=(row.data??{}) as Record<string,unknown>;
      const hero=heroById(typeof save["profileHeroId"]==="string"?save["profileHeroId"]:"")??ALL_HEROES[0];
      const levels=(save["heroLevels"]??{}) as Record<string,number>;
      const equip=(save["equip"]??{}) as Record<string,Equip>;
      const skills=(save["skills"]??{}) as Record<string,SkillLv>;
      const stars=(save["starAscend"]??{}) as Record<string,number>;
      return {id:row.telegram_id,name:row.player_name,level:Number(save["playerLevel"]??1),vip:effectiveVipLevel(Number(save["vip"]??0),Number(save["vipExp"]??0)),power:hero?power(applyProgress(hero,levels[hero.id]??1,equip[hero.id],skills[hero.id],currentStars(hero.stars,stars[hero.id]??0))):0,avatar:hero?.portrait_image??hero?.portraitAsset??"",avatarHero:hero?.id??"",lastActive:row.updated_at,sent:(sent.data??[]).some(gift=>gift.receiver_id===row.telegram_id)};
    });
    out.players=data.action==="search"?players:players.filter(row=>friendIds.includes(row.id));
    out.incoming=players.filter(row=>incomingIds.includes(row.id));out.outgoing=players.filter(row=>outgoingIds.includes(row.id));
    return out;
  } catch {return {...out,error:"unavailable"};}
});