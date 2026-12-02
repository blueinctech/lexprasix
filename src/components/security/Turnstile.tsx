"use client";

import { createContext, useContext, useEffect, useRef } from "react";

// Cloudflare Turnstile widget. The site key comes from TURNSTILE_SITE_KEY on the
// server (root layout → TurnstileProvider); with no key the widget is not shown.
// The widget adds a hidden "cf-turnstile-response" input to the surrounding form,
// and also reports the token through onToken for forms that send their own payload.

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile failed to load")));
    s.onerror = () => {
      loading = null;
      reject(new Error("Turnstile failed to load"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

const SiteKeyContext = createContext("");

export function TurnstileProvider({ siteKey, children }: { siteKey: string; children: React.ReactNode }) {
  return <SiteKeyContext.Provider value={siteKey}>{children}</SiteKeyContext.Provider>;
}

/** True when the widget is shown, so forms should wait for a token before sending. */
export function useTurnstileEnabled(): boolean {
  return Boolean(useContext(SiteKeyContext));
}

export const TURNSTILE_PROMPT = "Please complete the security check above the button.";

export function Turnstile({
  onToken,
  resetSignal,
  theme = "light",
  action,
  className,
}: {
  onToken?: (token: string) => void;
  /** Changing this value resets the widget (tokens can only be used once). */
  resetSignal?: unknown;
  theme?: "light" | "dark" | "auto";
  action?: string;
  className?: string;
}) {
  const siteKey = useContext(SiteKeyContext);
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const tokenCb = useRef(onToken);
  const firstSignal = useRef(true);

  useEffect(() => {
    tokenCb.current = onToken;
  });

  useEffect(() => {
    if (!siteKey || !box.current) return;
    let cancelled = false;
    const el = box.current;
    loadTurnstile()
      .then((api) => {
        if (cancelled) return;
        widget.current = api.render(el, {
          sitekey: siteKey,
          theme,
          size: "flexible",
          action,
          callback: (t: string) => tokenCb.current?.(t),
          "expired-callback": () => tokenCb.current?.(""),
          "error-callback": () => tokenCb.current?.(""),
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, [siteKey, theme, action]);

  useEffect(() => {
    if (firstSignal.current) {
      firstSignal.current = false;
      return;
    }
    if (widget.current && window.turnstile) {
      window.turnstile.reset(widget.current);
      tokenCb.current?.("");
    }
  }, [resetSignal]);

  if (!siteKey) return null;
  return <div ref={box} className={className ?? "min-h-[65px] w-full max-w-[400px]"} />;
}
