import { adPublisher } from "./config";

type TcData = {
  cmpStatus?: string;
  eventStatus?: string;
  gdprApplies?: boolean;
};

type PrivacyCallback =
  | { CONSENT_API_READY: () => void; CONSENT_DATA_READY?: never }
  | { CONSENT_DATA_READY: () => void; CONSENT_API_READY?: never }
  | (() => void);

type GooglePrivacy = {
  callbackQueue?: { push(callback: PrivacyCallback): unknown };
  showRevocationMessage?: () => void;
};

declare global {
  interface Window {
    adsbygoogle?: { push(request: Record<string, never>): unknown };
    googlefc?: GooglePrivacy;
    __tcfapi?: (command: "addEventListener", version: number, callback: (data: TcData, success: boolean) => void) => void;
  }
}

export type RevocationState = "unknown" | "available" | "unavailable";

const scriptPrefix = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js";
const listeners = new Set<() => void>();
let scriptStarted = false;
let privacyObserved = false;
let revocationState: RevocationState = "unknown";
let pendingRequest: { onUnavailable?: () => void; timer?: number } | null = null;

function notify() {
  listeners.forEach((listener) => listener());
}

function clearPending() {
  if (!pendingRequest) return null;
  const current = pendingRequest;
  if (current.timer !== undefined) window.clearTimeout(current.timer);
  pendingRequest = null;
  return current;
}

function setRevocationState(next: RevocationState) {
  if (revocationState === next) return;
  revocationState = next;
  notify();
}

export function getRevocationState(): RevocationState {
  return revocationState;
}

export function subscribeToPrivacyControls(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function observePrivacyControls() {
  if (privacyObserved || typeof window === "undefined") return;
  privacyObserved = true;

  const privacy = window.googlefc ??= {};
  const queue = privacy.callbackQueue ??= [] as PrivacyCallback[];
  queue.push({
    CONSENT_API_READY: () => {
      if (typeof window.__tcfapi !== "function") {
        setRevocationState("unavailable");
        clearPending()?.onUnavailable?.();
        return;
      }
      window.__tcfapi("addEventListener", 2, (data, success) => {
        if (!success) return;
        if (data?.gdprApplies === false) {
          setRevocationState("unavailable");
          clearPending()?.onUnavailable?.();
          return;
        }
        if (data?.gdprApplies === true && typeof window.googlefc?.showRevocationMessage === "function") {
          setRevocationState("available");
          if (pendingRequest) {
            clearPending();
            window.googlefc.showRevocationMessage();
          }
        }
      });
    },
  });
}

export function ensureAdSenseScript() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  observePrivacyControls();
  if (scriptStarted) return;
  scriptStarted = true;

  const existing = document.querySelector?.(`script[src^="${scriptPrefix}"]`);
  if (existing) return;

  const script = document.createElement("script");
  script.async = true;
  script.crossOrigin = "anonymous";
  script.src = `${scriptPrefix}?client=${adPublisher}`;
  document.head.append(script);
}

export function openPrivacySettings() {
  if (typeof window === "undefined" || revocationState === "unavailable") return false;
  const show = window.googlefc?.showRevocationMessage;
  if (typeof show !== "function") return false;
  clearPending();
  show();
  return true;
}

export function requestPrivacySettings(onUnavailable?: () => void) {
  ensureAdSenseScript();
  if (openPrivacySettings()) return;
  if (revocationState === "unavailable") {
    onUnavailable?.();
    return;
  }
  clearPending();
  const timer = window.setTimeout(() => {
    if (!openPrivacySettings()) {
      setRevocationState("unavailable");
      clearPending()?.onUnavailable?.();
    }
  }, 2500);
  pendingRequest = { onUnavailable, timer };
}
