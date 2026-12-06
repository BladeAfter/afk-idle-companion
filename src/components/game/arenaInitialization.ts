/** Wait briefly for Telegram, then initialize once; refreshing remains an explicit action. */
export function initializeArenaOnce(hasSession: () => boolean, load: () => void) {
  let attempts = 0;
  let done = false;
  const tick = () => {
    if (done) return;
    if (hasSession() || ++attempts > 16) {
      done = true;
      clearInterval(timer);
      load();
    }
  };
  const timer = setInterval(tick, 150);
  tick();
  return () => { done = true; clearInterval(timer); };
}