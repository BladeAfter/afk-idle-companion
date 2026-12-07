import { currentSummonHeroes } from "@/game/core/summonConfig";
import { simulateSummons } from "@/game/core/summonSimulation";
import { PROPOSED_SUMMON_CONFIG } from "@/game/core/summonSystem";

const config = { ...PROPOSED_SUMMON_CONFIG, active: true };
const results = simulateSummons(config, currentSummonHeroes(), 1_000_000);
console.log(JSON.stringify(results.map(({ mode, draws, counts, rates, guarantees, errors }) => ({ mode, draws, counts, rates, guarantees, errors })), null, 2));
if (results.some(result => result.draws !== 1_000_000 || result.errors.length > 0)) process.exitCode = 1;
