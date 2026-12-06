/** One result can finish only once, even when skip and playback end together. */
export function createBattleCompletionGate() {
  const completed = new WeakSet<object>();
  return (result: object) => {
    if (completed.has(result)) return false;
    completed.add(result);
    return true;
  };
}
