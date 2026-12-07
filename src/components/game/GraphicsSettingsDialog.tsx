import { assetCacheSize, clearAssetCache } from "@/lib/assetCache";
import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { SlidersHorizontal, X } from "lucide-react";
import { useI18n } from "@/i18n";
import {
  resetGraphicsConfig,
  setGraphicsQuality,
  updateGraphicsConfig,
  useGraphics,
  type GraphicsQuality,
} from "@/lib/graphics";
import { useLivePerfStats } from "@/lib/performanceMonitor";
import { useNetworkStatus } from "@/lib/networkRecovery";
import { playUiClick } from "@/lib/audio";

const PRESETS: readonly GraphicsQuality[] = ["low", "medium", "high", "ultra"];

function Toggle({ checked, onToggle, label }: { checked: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="gfx-switch"
      onClick={() => { playUiClick(); onToggle(); }}
    />
  );
}

export function GraphicsSettingsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { t } = useI18n();
  const { config } = useGraphics();
  const perf = useLivePerfStats();

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="gfx-overlay" />
        <Dialog.Content className="gfx-dialog" aria-describedby={undefined}>
          <header className="gfx-header">
            <Dialog.Title className="gfx-title"><SlidersHorizontal />{t("gfx.title")}</Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" className="gfx-close" aria-label={t("pf.close")}><X size={16} /></button>
            </Dialog.Close>
          </header>

          <div className="gfx-scroll">
            <section className="gfx-section">
              <h3 className="gfx-section-title">{t("gfx.quality_title")}</h3>
              <div className="gfx-presets" role="radiogroup" aria-label={t("gfx.quality_title")}>
                {PRESETS.map((level) => (
                  <button
                    key={level}
                    type="button"
                    role="radio"
                    aria-checked={config.quality === level}
                    className={`gfx-preset${config.quality === level ? " is-active" : ""}`}
                    onClick={() => { playUiClick(); setGraphicsQuality(level); }}
                  >
                    {t(`gfx.q_${level}`)}
                  </button>
                ))}
              </div>
              <p className="gfx-desc">{t(`gfx.q_${config.quality}_desc`)}</p>
            </section>

            <section className="gfx-section">
              <div className="gfx-row">
                <span>{t("gfx.auto_opt")}<small>{t("gfx.auto_opt_desc")}</small></span>
                <Toggle
                  checked={config.autoOptimize}
                  label={t("gfx.auto_opt")}
                  onToggle={() => updateGraphicsConfig({ autoOptimize: !config.autoOptimize })}
                />
              </div>
              <div className="gfx-row">
                <span>{t("gfx.data_saver")}<small>{t("gfx.data_saver_desc")}</small></span>
                <Toggle
                  checked={config.dataSaver}
                  label={t("gfx.data_saver")}
                  onToggle={() => updateGraphicsConfig({ dataSaver: !config.dataSaver })}
                />
              </div>
              <div className="gfx-row">
                <span>{t("gfx.show_fps")}<small>{t("gfx.show_fps_desc")}</small></span>
                <Toggle
                  checked={config.showFps}
                  label={t("gfx.show_fps")}
                  onToggle={() => updateGraphicsConfig({ showFps: !config.showFps })}
                />
              </div>
            </section>

            <section className="gfx-section">
              <h3 className="gfx-section-title">{t("gfx.audio_title")}</h3>
              <div className="gfx-row">
                <span>{t("gfx.audio_music")}</span>
                <Toggle checked={config.audio.music} label={t("gfx.audio_music")} onToggle={() => updateGraphicsConfig({ audio: { music: !config.audio.music } })} />
              </div>
              <div className="gfx-row">
                <span>{t("gfx.audio_sfx")}</span>
                <Toggle checked={config.audio.sfx} label={t("gfx.audio_sfx")} onToggle={() => updateGraphicsConfig({ audio: { sfx: !config.audio.sfx } })} />
              </div>
              <div className="gfx-row">
                <span>{t("gfx.audio_combat")}</span>
                <Toggle checked={config.audio.combatSfx} label={t("gfx.audio_combat")} onToggle={() => updateGraphicsConfig({ audio: { combatSfx: !config.audio.combatSfx } })} />
              </div>
              <label className="gfx-slider-row">
                <span>{t("gfx.audio_volume")}</span>
                <b>{config.audio.masterVolume}%</b>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={config.audio.masterVolume}
                  onChange={(e) => updateGraphicsConfig({ audio: { masterVolume: Number(e.target.value) } })}
                  className="col-span-2"
                />
              </label>
            </section>

            <StorageSection />

            <div className="gfx-metrics-bar">
              <div className="gfx-metric-pill"><span>FPS</span><b>{perf.fps > 0 ? `${perf.fps}` : "—"}</b></div>
              <div className="gfx-metric-pill"><span>{t("gfx.latency")}</span><b>{perf.latencyMs !== null ? `${perf.latencyMs} ms` : "—"}</b></div>
            </div>
          </div>

          <footer className="gfx-footer">
            <button type="button" className="gfx-reset-btn" onClick={() => { playUiClick(); resetGraphicsConfig(); }}>
              {t("gfx.reset")}
            </button>
            <button type="button" className="gfx-done-btn" onClick={() => { playUiClick(); onOpenChange(false); }}>
              {t("pf.close")}
            </button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function GraphicsQuickButton() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="gfx-trigger-btn" onClick={() => { playUiClick(); setOpen(true); }} aria-label={t("gfx.title")}>
        <SlidersHorizontal /><span>{t("gfx.short")}</span>
      </button>
      {open && <GraphicsSettingsDialog open={open} onOpenChange={setOpen} />}
    </>
  );
}

export function PerfOverlayBar() {
  const { t } = useI18n();
  const { config } = useGraphics();
  const perf = useLivePerfStats();
  const net = useNetworkStatus();

  const netMsg =
    net.state === "offline"
      ? t("gfx.net_offline")
      : net.state === "reconnecting"
        ? t("gfx.net_reconnecting")
        : net.pendingActions > 0 && net.state === "slow"
          ? t("gfx.net_confirming")
          : null;

  return (
    <>
      {netMsg && <div className="net-status-banner" role="status">{netMsg}</div>}
      {config.showFps && (
        <div className="gfx-hud-pill" aria-label="FPS">
          <span>{perf.fps > 0 ? `${perf.fps} FPS` : "… FPS"}</span>
          {perf.latencyMs !== null && <span>· {perf.latencyMs}ms</span>}
        </div>
      )}
    </>
  );
}
function StorageSection() {
  const { t } = useI18n();
  const [bytes, setBytes] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = () => { void assetCacheSize().then(setBytes); };
  useEffect(refresh, []);
  return (
    <section className="gfx-section">
      <h3 className="gfx-section-title">{t("gfx.storage_title")}</h3>
      <div className="gfx-row">
        <span>{t("gfx.storage_size")}</span>
        <b>{bytes === null ? "—" : `${(bytes / 1048576).toFixed(1)} MB`}</b>
      </div>
      <p className="gfx-row" style={{ fontSize: "0.8em", opacity: 0.75 }}>{t("gfx.storage_hint")}</p>
      <button type="button" className="gfx-reset-btn" disabled={busy}
        onClick={() => { playUiClick(); setBusy(true); void clearAssetCache().finally(() => { setBusy(false); refresh(); }); }}>
        {t("gfx.storage_clear")}
      </button>
    </section>
  );
}
