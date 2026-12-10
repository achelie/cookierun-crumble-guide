"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useLocale } from "@/i18n/provider";
import { localizedPath } from "@/i18n/config";
import { adMode } from "@/lib/ads/config";
import {
  ensureAdSenseScript,
  getRevocationState,
  openPrivacySettings,
  requestPrivacySettings,
  subscribeToPrivacyControls,
} from "@/lib/ads/google";

const hash = "#privacy-cookie-settings";
const labels = {
  en: "Privacy and cookie settings", "zh-Hant": "隱私與 Cookie 設定", ja: "プライバシーと Cookie の設定",
  ko: "개인정보 및 쿠키 설정", th: "การตั้งค่าความเป็นส่วนตัวและคุกกี้",
};
const serverSnapshot = () => "unknown" as const;

export function PrivacySettings({ monetized = false }: { monetized?: boolean }) {
  const locale = useLocale();
  const home = localizedPath("/", locale);
  const privacyFallback = `${localizedPath("/privacy/", locale)}#consent`;
  const revocationState = useSyncExternalStore(subscribeToPrivacyControls, getRevocationState, serverSnapshot);

  useEffect(() => {
    if (adMode !== "live" || !monetized) return;
    ensureAdSenseScript();
    if (window.location.pathname === home && window.location.hash === hash) {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      requestPrivacySettings();
    }
  }, [home, monetized]);

  if (adMode !== "live") return null;

  const href = monetized && revocationState === "unavailable" ? privacyFallback : `${home}${hash}`;
  return (
    <a
      id={hash.slice(1)}
      href={href}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (!monetized) return;
        if (openPrivacySettings()) {
          event.preventDefault();
          return;
        }
        if (revocationState === "unavailable") return;
        event.preventDefault();
        requestPrivacySettings(() => {
          window.location.assign(privacyFallback);
        });
      }}
    >
      {labels[locale]}
    </a>
  );
}
