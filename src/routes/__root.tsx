import { LanguageGate } from "@/components/game/LanguageSelector";
import { startViewportSync } from "@/lib/viewport";
import { startOrientationSync } from "@/lib/orientation";
import { RotateOverlay } from "@/components/game/RotateOverlay";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { installImageGuard } from "@/lib/imageGuard";
import { registerAssetCache } from "@/lib/assetCache";
import { initLocale, useI18n } from "@/i18n";
import { getGraphicsConfig, initGraphics } from "@/lib/graphics";
import { getLivePerfStats, inspectResourceTimings, startPerformanceMonitor } from "@/lib/performanceMonitor";
import { getNetworkStatus, startNetworkRecovery } from "@/lib/networkRecovery";
import { reportClientPerfMetric } from "@/lib/perfTelemetry.functions";

import appCss from "../styles.css?url";
import verticalCoreCss from "../styles/vertical-core.css?url";
import verticalCampaignHeroesCss from "../styles/vertical-campaign-heroes.css?url";
import verticalModesACss from "../styles/vertical-modes-a.css?url";
import verticalModesBCss from "../styles/vertical-modes-b.css?url";
import profileCss from "../styles/profile.css?url";
import loadingCss from "../styles/loading.css?url";
import campaignAfkCss from "../styles/campaign-afk.css?url";
import mobilePolishCss from "../styles/mobile-polish.css?url";
import guildPremiumCss from "../styles/guild-premium.css?url";
import vipCss from "../styles/vip.css?url";
import playerAvatarCss from "../styles/player-avatar.css?url";
import graphicsCss from "../styles/graphics.css?url";
import pveDifficultyCss from "../styles/pve-difficulty.css?url";
import summonOddsCss from "../styles/summon-odds.css?url";
import { LoadingScreen } from "@/components/game/LoadingScreen";
import { PerfOverlayBar } from "@/components/game/GraphicsSettingsDialog";
import { TutorialGuide } from "@/components/game/tutorial/TutorialGuide";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">{t("error.not_found")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("error.not_found_detail")}</p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("error.go_home")}
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  const { t } = useI18n();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">{t("error.load")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("error.load_detail")}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {t("error.retry")}
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            {t("error.go_home")}
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Idle Multiverse — Idle RPG" },
      { name: "description", content: "Premium anime fantasy idle RPG." },
      { name: "author", content: "Lovable" },
      { property: "og:title", content: "Idle Multiverse — Idle RPG" },
      { property: "og:description", content: "Premium anime fantasy idle RPG." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@Lovable" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "stylesheet", href: verticalCoreCss },
      { rel: "stylesheet", href: verticalCampaignHeroesCss },
      { rel: "stylesheet", href: verticalModesACss },
      { rel: "stylesheet", href: verticalModesBCss },
      { rel: "stylesheet", href: profileCss },
      { rel: "stylesheet", href: loadingCss },
      { rel: "stylesheet", href: campaignAfkCss },
      { rel: "stylesheet", href: mobilePolishCss },
      { rel: "stylesheet", href: guildPremiumCss },
      { rel: "stylesheet", href: vipCss },
      { rel: "stylesheet", href: playerAvatarCss },
      { rel: "stylesheet", href: graphicsCss },
      { rel: "stylesheet", href: pveDifficultyCss },
      { rel: "stylesheet", href: summonOddsCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800&family=Nunito:wght@600;700;800;900&display=swap" },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const [bootReady, setBootReady] = useState(false);
  const onBootComplete = useCallback(() => setBootReady(true), []);
  const { queryClient } = Route.useRouteContext();
  useEffect(() => { initLocale(); }, []);
  useEffect(() => {
    initGraphics();
    const stopPerf = startPerformanceMonitor();
    const stopNet = startNetworkRecovery();
    const timer = window.setTimeout(() => {
      if (sessionStorage.getItem("perf-reported") || getNetworkStatus().state === "offline") return;
      sessionStorage.setItem("perf-reported", "1");
      inspectResourceTimings();
      const cfg = getGraphicsConfig();
      const s = getLivePerfStats();
      void reportClientPerfMetric({
        data: {
          quality: cfg.quality,
          dataSaver: cfg.dataSaver,
          autoOptimize: cfg.autoOptimize,
          loadMs: s.bootLoadMs,
          avgFps: s.fps,
          transferKb: s.transferKb,
          loadFailures: s.loadFailures,
          connectionErrors: s.connectionErrors,
          reconnects: s.reconnects,
          heaviestScreen: s.heaviestScreen,
          screenRenderMs: s.screenRenderMs,
          heaviestAsset: s.heaviestAsset,
          heaviestAssetKb: s.heaviestAssetKb,
        },
      }).catch(() => undefined);
    }, 12_000);
    return () => {
      window.clearTimeout(timer);
      stopPerf();
      stopNet();
    };
  }, []);
  useEffect(() => installImageGuard(), []);
  useEffect(() => registerAssetCache(), []);
  useEffect(() => {
    // Load Telegram after hydration: its script mutates <html>, which must match SSR first.
    let script = document.querySelector<HTMLScriptElement>("script[data-telegram-web-app]");
    if (!script) {
      script = document.createElement("script");
      script.src = "https://telegram.org/js/telegram-web-app.js";
      script.async = true;
      script.dataset["telegramWebApp"] = "true";
      document.head.appendChild(script);
    }
    // Player-data sync is started by <LoadingScreen /> so the game opens only once it finishes.
    const stopViewport = startViewportSync();
    const stopOrientation = startOrientationSync();
    return () => { stopViewport(); stopOrientation(); };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <LanguageGate ready={bootReady}><Outlet /><TutorialGuide /></LanguageGate>
      <PerfOverlayBar />
      <RotateOverlay />
      <LoadingScreen onComplete={onBootComplete} />
    </QueryClientProvider>
  );
}
