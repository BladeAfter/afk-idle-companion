import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { LOCALES, RTL, matchLocale, prepareLocale, translate, useI18n, type Locale } from "@/i18n";
import { languagePreference } from "@/i18n/locales";
import { confirmLanguage } from "@/i18n/languagePreferences";
import { useGame } from "@/game/core/store";
import "./language-selector.css";

function detectedLocale() {
  const tg = window.Telegram?.WebApp as unknown as
    { initDataUnsafe?: { user?: { language_code?: string } } } | undefined;
  return matchLocale(tg?.initDataUnsafe?.user?.language_code ?? navigator.language);
}
export function LanguageSelector({
  firstAccess = false,
  initialLocale,
  onClose,
}: {
  firstAccess?: boolean;
  initialLocale?: Locale;
  onClose: (saved: boolean) => void;
}) {
  const [draft, setDraft] = useState<Locale>(initialLocale ?? detectedLocale);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const panel = useRef<HTMLDivElement>(null),
    request = useRef(0);
  const t = (key: string) => translate(draft, key);
  useEffect(() => {
    let alive = true;
    void prepareLocale(draft).then(() => {
      if (alive) setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [draft]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
    return () => previous?.focus();
  }, [ready]);
  const choose = async (code: Locale) => {
    const token = ++request.current;
    setError(false);
    await prepareLocale(code);
    if (token === request.current) setDraft(code);
  };
  const save = async () => {
    if (saving || !ready) return;
    setSaving(true);
    setError(false);
    try {
      await confirmLanguage(draft);
      onClose(true);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };
  if (!ready)
    return createPortal(<div className="language-shade" aria-busy="true" />, document.body);
  return createPortal(
    <div className="language-shade" onClick={(event) => event.stopPropagation()}>
      <div
        ref={panel}
        className="language-palace"
        role="dialog"
        aria-modal="true"
        aria-labelledby="language-heading"
        dir={RTL.has(draft) ? "rtl" : "ltr"}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !firstAccess && !saving) {
            event.stopPropagation();
            onClose(false);
          }
          if (event.key === "Tab") {
            const buttons = Array.from(
              panel.current!.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"),
            );
            const first = buttons[0],
              last = buttons.at(-1);
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last?.focus();
            }
            if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <div className="language-sparks" aria-hidden>
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} style={{ "--i": i } as CSSProperties} />
          ))}
        </div>
        <header>
          <h1 id="language-heading">{t(firstAccess ? "language.welcome" : "language.change")}</h1>
          <h2>{t("language.choose")}</h2>
          <p>{t("language.description")}</p>
        </header>
        <div className="language-options" role="radiogroup" aria-label={t("language.choose")}>
          {LOCALES.map((language, index) => (
            <button
              key={language.code}
              type="button"
              role="radio"
              aria-checked={draft === language.code}
              tabIndex={draft === language.code ? 0 : -1}
              disabled={saving}
              onClick={() => void choose(language.code)}
              onKeyDown={(event) => {
                if (["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"].includes(event.key)) {
                  event.preventDefault();
                  const inlineDirection = RTL.has(draft) ? -1 : 1;
                  const offset =
                    event.key === "ArrowDown"
                      ? 2
                      : event.key === "ArrowUp"
                        ? -2
                        : event.key === "ArrowRight"
                          ? inlineDirection
                          : -inlineDirection;
                  const next = (index + offset + 10) % 10;
                  void choose(LOCALES[next]!.code);
                  panel.current
                    ?.querySelectorAll<HTMLButtonElement>('[role="radio"]')
                    [next]?.focus();
                }
              }}
            >
              <img src={`/language/flags/${language.flag}.png`} alt="" width="160" height="110" />
              <span lang={language.code} dir={RTL.has(language.code) ? "rtl" : "ltr"}>
                {language.name}
                <small dir="ltr">{language.short}</small>
              </span>
              <i aria-hidden className="language-selected-mark" />
            </button>
          ))}
        </div>
        <footer>
          {error && <p role="alert">{t("language.failed")}</p>}
          <button
            type="button"
            className="language-confirm"
            disabled={!ready || saving}
            onClick={() => void save()}
          >
            {t(saving ? "language.saving" : firstAccess ? "language.confirm" : "language.save")}
          </button>
          {!firstAccess && (
            <button
              type="button"
              className="language-cancel"
              disabled={saving}
              onClick={() => onClose(false)}
            >
              {t("language.cancel")}
            </button>
          )}
          <p>{t("language.hint")}</p>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

export function LanguageButton() {
  const { locale, t } = useI18n();
  const [open, setOpen] = useState(false),
    [notice, setNotice] = useState(false);
  const language = LOCALES.find((l) => l.code === locale)!;
  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(false), 3500);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [notice]);
  return (
    <>
      <button
        type="button"
        className="language-profile-button"
        onClick={() => setOpen(true)}
        aria-label={t("language.change")}
      >
        <img src={`/language/flags/${language.flag}.png`} alt="" />
        <b dir="ltr">{language.short}</b>
        <span aria-hidden>⌄</span>
      </button>
      {open && (
        <LanguageSelector
          initialLocale={locale}
          onClose={(saved) => {
            setOpen(false);
            if (saved) setNotice(true);
          }}
        />
      )}
      {notice && (
        <p className="language-notice" role="status">
          {t("language.updated")}
        </p>
      )}
    </>
  );
}

export function LanguageGate({ ready, children }: { ready: boolean; children: ReactNode }) {
  const g = useGame();
  const open = ready && !languagePreference(g.languagePreference);
  return (
    <>
      <div inert={!ready || open} aria-hidden={!ready || open} style={{ display: "contents" }}>
        {children}
      </div>
      {open && (
        <LanguageSelector
          firstAccess
          onClose={() => {
            /* Confirmed preference updates the shared store. */
          }}
        />
      )}
    </>
  );
}
