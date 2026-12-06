import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import type { HeroDef } from '@/game/heroes';
import { useGame } from '@/game/core/store';
import { currentStars, starAscensionCost, starMultiplier, MAX_HERO_STARS } from '@/game/core/stars';
import { currentRarity, RARITY } from '@/game/core/rarity';
import { useI18n } from '@/i18n';
import { Modal } from './Modal';
import { SEAL_ART, FRAGMENT_ART } from './heroSealArt';
import './hero-ascension-seals.css';

export function HeroAscensionSeals({ base }: { base: HeroDef }) {
  const g=useGame(),{t,n}=useI18n(),navigate=useNavigate();
  const ascensions=g.starAscend[base.id]??0, stars=currentStars(base.stars,ascensions);
  const cost=starAscensionCost(stars),fragments=g.shards[base.id]??0;
  const rarity=currentRarity(base.rarity,g.ascend[base.id]??0);
  const enough=!!cost&&fragments>=cost.fragments&&g.gold>=cost.gold;
  const [selected,setSelected]=useState<number|null>(null),[burst,setBurst]=useState(false);
  const previous=useRef({id:base.id,ascensions});
  useEffect(()=>{
    if(previous.current.id===base.id&&ascensions>previous.current.ascensions){setBurst(true); const timer=setTimeout(()=>setBurst(false),1400);previous.current={id:base.id,ascensions};return()=>clearTimeout(timer);}
    previous.current={id:base.id,ascensions};setBurst(false);return undefined;
  },[base.id,ascensions]);
  const go=()=>navigate({to:'/temple',search:{hero:base.id,tab:'ascension'}});
  const selectedFrom=selected===null?stars:Math.min(MAX_HERO_STARS,base.stars+selected);
  const selectedCost=starAscensionCost(selectedFrom);
  const benefit=selectedCost?((starMultiplier(selectedFrom+1)/starMultiplier(selectedFrom)-1)*100):0;
  return <section className={`hero-seals ${burst?'is-unlocked':''}`} style={{'--seal-accent':RARITY[rarity].color} as CSSProperties} aria-label={t('seal.title')}>
    <header><strong>{t('seal.title')}</strong><Button variant="ghost" className="hero-seals-action" onClick={go} data-available={enough}>{stars>=MAX_HERO_STARS?t('temple.max_stars'):t('hd.ascend')} <span aria-hidden>›</span></Button></header>
    <div className="hero-seals-track">{SEAL_ART.map((art,i)=>{
      const state=i<Math.min(4,ascensions)?'done':i===ascensions?'current':'locked';
      return <Button key={art} variant="ghost" className={`hero-seal is-${state}`} onClick={()=>setSelected(i)} aria-label={`${t(`seal.${i}.name`)} · ${t(state==='done'?'hd.st_done':state==='current'?'hd.st_ready':'hd.st_locked')}`} title={t(`seal.${i}.name`)}><img src={art} alt=""/><b>{['I','II','III','IV'][i]}</b></Button>;
    })}<div className="hero-seals-fragments"><img src={FRAGMENT_ART} alt=""/><div><small>{t('temple.fragments')}</small><b dir="ltr">{n(fragments)}{cost?` / ${n(cost.fragments)}`:''}</b>{cost&&<progress value={Math.min(fragments,cost.fragments)} max={cost.fragments} aria-label={t('temple.fragments')}/>}</div></div></div>
    {selected!==null&&<Modal variant="guild" title={t(`seal.${selected}.name`)} onClose={()=>setSelected(null)}><div className="hero-seal-detail"><img src={SEAL_ART[selected]} alt=""/><p>{t('seal.stars',{from:n(selectedFrom),to:n(Math.min(MAX_HERO_STARS,selectedFrom+1))})}</p>{selectedCost?<><dl><div><dt>{t('temple.fragments')}</dt><dd>{n(fragments)} / {n(selectedCost.fragments)}</dd></div><div><dt>{t('temple.gold')}</dt><dd>{n(g.gold)} / {n(selectedCost.gold)}</dd></div><div><dt>{t('seal.stats')}</dt><dd>+{n(benefit)}%</dd></div></dl><p>{selectedFrom<stars?t('hd.st_done'):selectedFrom>stars?t('seal.previous'):enough?t('temple.can_ascend'):t('temple.not_enough')}</p></>:<p>{t('temple.max_stars')}</p>}<Button variant="ghost" className="hero-seals-action" onClick={go}>{t('hd.ascend')} ›</Button></div></Modal>}
  </section>;
}
