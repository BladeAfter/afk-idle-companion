/** Star ascension is authoritative only through the atomic server RPC, never a general save write. */
export function preserveServerAscension(incoming: Record<string, unknown>, current: Record<string, unknown>): Record<string, unknown> {
  return {
    ...incoming,
    languagePreference: current["languagePreference"] ?? null,
    virtualCurrencyHistory: current["virtualCurrencyHistory"] ?? [],
    starAscend: current["starAscend"] ?? {},
    calculatedStats: current["calculatedStats"] ?? {},
    ascensionHistory: current["ascensionHistory"] ?? [],
    resonance: current["resonance"] ?? { heroIds: [], teamIds: [] },
    marketHistory: current["marketHistory"] ?? [],
  };
}
