/**
 * App-wide safety net for <img> loading on mobile WebViews: a failed image gets one delayed
 * fresh retry, then is hidden instead of showing the browser's white broken-image box.
 * Components with their own onError fallback change `src` first, so they are left alone.
 */
export function installImageGuard(): () => void {
  const onError = (e: Event) => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    const failed = img.currentSrc || img.src;
    setTimeout(() => {
      if ((img.currentSrc || img.src) !== failed || img.naturalWidth > 0) return;
      if (!img.dataset["guardRetry"] && !failed.startsWith("data:")) {
        img.dataset["guardRetry"] = "1";
        const sep = failed.includes("?") ? "&" : "?";
        setTimeout(() => { if (img.isConnected) img.src = `${failed}${sep}retry=1`; }, 900);
      } else {
        img.style.visibility = "hidden";
      }
    }, 0);
  };
  document.addEventListener("error", onError, true);
  // Server-rendered images can fail before hydration installs the listener.
  for (const img of document.images) {
    if (img.complete && img.naturalWidth === 0 && img.getAttribute("src")) onError({ target: img } as unknown as Event);
  }
  return () => document.removeEventListener("error", onError, true);
}
