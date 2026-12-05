import { useEffect, useState } from "react";
import { ALL_HEROES } from "@/game/heroes";
import { MONSTERS } from "@/game/core/monsters";
import {
  INFLICTED_EFFECTS, OFFICIAL_CLASSES, OFFICIAL_GROWTH, officialClass,
  type ClassOverride, type CombatTuning, type InflictedEffect, type OfficialClass, type TargetPriority,
} from "@/game/core/classCatalog";
import { CLASS_COMBAT_RULES } from "@/game/core/heroClasses";
import { publishClassTuning, useClassTuning } from "@/game/core/classTuningClient";
import { canManageCombat, saveCombatTuning, simulateCombatTuning } from "@/lib/combat-admin.functions";
import { useI18n } from "@/i18n";
import { Modal } from "./Modal";

const CATALOG = [...ALL_HEROES, ...MONSTERS];
const PRIORITIES: TargetPriority[] = ["front", "weak", "group", "threat", "armored"];
const GROWTH_KEYS = [{ key: "hp", label: "HP" }, { key: "attack", label: "ATK" }, { key: "defense", label: "DEF" }, { key: "speed", label: "SPD" }] as const;

export function CombatAdminEntry() {
  const { t } = useI18n();
  const tuning = useClassTuning();
  const [allowed, setAllowed] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const initData = window.Telegram?.WebApp?.initData;
    if (initData) void canManageCombat({ data: { initData } }).then((result) => setAllowed(result.allowed)).catch(() => undefined);
  }, []);
  if (!allowed) return null;
  return (
    <>
      <button type="button" className="gd-action gd-action-secondary" onClick={() => setOpen(true)}>{t("class.admin.title")}</button>
      {open && <CombatAdmin initial={tuning} onClose={() => setOpen(false)} />}
    </>
  );
}

function CombatAdmin({ initial, onClose }: { initial: CombatTuning; onClose: () => void }) {
  const { t, n } = useI18n();
  const [draft, setDraft] = useState(initial);
  const [classId, setClassId] = useState<OfficialClass>("Warrior");
  const [unitId, setUnitId] = useState(CATALOG[0]!.id);
  const [allies, setAllies] = useState<string[]>(ALL_HEROES.slice(0, 5).map((hero) => hero.id));
  const [enemies, setEnemies] = useState<string[]>(MONSTERS.slice(0, 5).map((hero) => hero.id));
  const [seed, setSeed] = useState(7);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const override = draft.units?.[unitId] ?? {};
  const growth = draft.growth?.[classId] ?? OFFICIAL_GROWTH[classId];
  const balance = draft.balance?.[classId] ?? CLASS_COMBAT_RULES[classId];
  const effect = override.effects?.[0];
  const updateUnit = (patch: ClassOverride) => setDraft((value) => ({ ...value, units: { ...value.units, [unitId]: { ...override, ...patch } } }));
  const updateEffect = (patch: Partial<NonNullable<ClassOverride["effects"]>[number]>) => {
    updateUnit({ effects: [{ kind: "burn", chance: .75, duration: 2, strength: .1, ...effect, ...patch }] });
  };
  const distribution = CATALOG.reduce((counts, hero) => {
    const id = officialClass(hero, draft);
    counts[id] = (counts[id] ?? 0) + 1;
    return counts;
  }, {} as Partial<Record<OfficialClass, number>>);
  const run = async (publish: boolean) => {
    const initData = window.Telegram?.WebApp?.initData;
    if (busy || !initData) return;
    setBusy(true);
    setFeedback("");
    try {
      if (publish) {
        const saved = await saveCombatTuning({ data: { initData, tuning: draft } });
        publishClassTuning(saved);
        setFeedback(t("formation.saved"));
      } else {
        const result = await simulateCombatTuning({ data: { initData, tuning: draft, seed, allies, enemies } });
        setFeedback([t(result.win ? "battle.victory" : "battle.defeat"), t("battle.team_damage") + " " + n(result.allyDamage), t("battle.damage_taken") + " " + n(result.enemyDamage)].join(" · "));
      }
    } catch {
      setFeedback(t("common.error"));
    } finally {
      setBusy(false);
    }
  };
  const readSelections = (select: HTMLSelectElement) => Array.from(select.selectedOptions, (item) => item.value).slice(0, 5);
  return (
    <Modal title={t("class.admin.title")} onClose={() => !busy && onClose()} variant="guild">
      <div className="class-admin">
        <div className="class-admin-dist" aria-label={t("class.admin.distribution")}>
          {OFFICIAL_CLASSES.map((role) => <span key={role}>{t("class." + role)} <b>{distribution[role] ?? 0}</b></span>)}
        </div>
        <fieldset>
          <legend>{t("class.admin.unit")}</legend>
          <select aria-label={t("class.admin.unit")} value={unitId} onChange={(e) => setUnitId(e.target.value)}>
            {CATALOG.map((hero) => <option key={hero.id} value={hero.id}>{hero.name}</option>)}
          </select>
          <div className="class-admin-grid">
            <label>{t("ui.classes")}<select value={override.class ?? ""} onChange={(e) => {
              if (e.target.value) updateUnit({ class: e.target.value as OfficialClass });
              else { const { class: _, ...rest } = override; setDraft({ ...draft, units: { ...draft.units, [unitId]: rest } }); }
            }}>
              <option value="">{t("class.admin.default")}</option>
              {OFFICIAL_CLASSES.map((role) => <option key={role} value={role}>{t("class." + role)}</option>)}
            </select></label>
            <label>{t("class.admin.priority")}<select value={override.priority ?? ""} onChange={(e) => {
              if (e.target.value) updateUnit({ priority: e.target.value as TargetPriority });
              else { const { priority: _, ...rest } = override; setDraft({ ...draft, units: { ...draft.units, [unitId]: rest } }); }
            }}>
              <option value="">{t("class.admin.default")}</option>
              {PRIORITIES.map((value) => <option key={value} value={value}>{t("class.priority." + value)}</option>)}
            </select></label>
            <label>{t("class.admin.effect")}<select value={effect?.kind ?? (override.effects ? "none" : "")} onChange={(e) => {
              if (e.target.value === "none") updateUnit({ effects: [] });
              else if (e.target.value) updateEffect({ kind: e.target.value as InflictedEffect });
              else { const { effects: _, ...rest } = override; setDraft({ ...draft, units: { ...draft.units, [unitId]: rest } }); }
            }}>
              <option value="">{t("class.admin.default")}</option><option value="none">{t("class.admin.none")}</option>
              {INFLICTED_EFFECTS.map((kind) => <option key={kind} value={kind}>{t("class.fx." + kind)}</option>)}
            </select></label>
            {effect && (["duration", "strength", "chance"] as const).map((key) => (
              <label key={key}>{t("class.admin." + key)}<input type="number" step={key === "duration" ? 1 : .01} value={effect[key]} onChange={(e) => updateEffect({ [key]: Number(e.target.value) })} /></label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>{t("class.admin.balance")}</legend>
          <select aria-label={t("ui.classes")} value={classId} onChange={(e) => setClassId(e.target.value as OfficialClass)}>
            {OFFICIAL_CLASSES.map((role) => <option key={role} value={role}>{t("class." + role)}</option>)}
          </select>
          <div className="class-admin-grid">
            {GROWTH_KEYS.map(({ key, label }) => <label key={key}>{label}<input type="number" step=".005" value={growth[key]} onChange={(e) => setDraft({
              ...draft, growth: { ...draft.growth, [classId]: { ...growth, [key]: Number(e.target.value) } },
            })} /></label>)}
            {(["damage", "specialDamage", "damageReduction"] as const).map((key) => <label key={key}>{t("class.admin." + key)}<input type="number" step=".01" value={balance[key]} onChange={(e) => {
              const { damage, specialDamage, damageReduction } = balance;
              setDraft({ ...draft, balance: { ...draft.balance, [classId]: { damage, specialDamage, damageReduction, [key]: Number(e.target.value) } } });
            }} /></label>)}
          </div>
        </fieldset>
        <fieldset>
          <legend>{t("class.admin.simulate")}</legend>
          <div className="class-admin-grid">
            <label>{t("nav.heroes")}<select multiple size={4} value={allies} onChange={(e) => setAllies(readSelections(e.target))}>
              {ALL_HEROES.map((hero) => <option key={hero.id} value={hero.id}>{hero.name}</option>)}
            </select></label>
            <label>{t("campaign.enemy")}<select multiple size={4} value={enemies} onChange={(e) => setEnemies(readSelections(e.target))}>
              {MONSTERS.map((hero) => <option key={hero.id} value={hero.id}>{hero.name}</option>)}
            </select></label>
            <label>Seed<input type="number" min={1} max={2147483647} value={seed} onChange={(e) => setSeed(Number(e.target.value))} /></label>
          </div>
        </fieldset>
        {feedback && <p className="gd-inline-note" role="status">{feedback}</p>}
        <div className="gd-button-row">
          <button type="button" className="gd-action gd-action-secondary" disabled={busy || !allies.length || !enemies.length} onClick={() => void run(false)}>{t("class.admin.simulate")}</button>
          <button type="button" className="gd-action gd-action-primary" disabled={busy} onClick={() => void run(true)}>{t("class.admin.publish")}</button>
        </div>
      </div>
    </Modal>
  );
}
