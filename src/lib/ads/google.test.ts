import { afterEach, describe, expect, it, vi } from "vitest";

describe("AdSense runtime and configuration", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("reuses an existing AdSense head script instead of injecting a duplicate", async () => {
    const append = vi.fn();
    const createElement = vi.fn();
    vi.stubGlobal("window", { googlefc: { callbackQueue: [] } });
    vi.stubGlobal("document", {
      querySelector: vi.fn(() => ({ tagName: "SCRIPT" })),
      createElement,
      head: { append },
    });

    const { ensureAdSenseScript } = await import("./google");
    ensureAdSenseScript();

    expect(createElement).not.toHaveBeenCalled();
    expect(append).not.toHaveBeenCalled();
  });

  it("injects the AdSense script once when it is not already in the document", async () => {
    const script: Record<string, unknown> = {};
    const append = vi.fn();
    vi.stubGlobal("window", { googlefc: { callbackQueue: [] } });
    vi.stubGlobal("document", {
      querySelector: vi.fn(() => null),
      createElement: vi.fn(() => script),
      head: { append },
    });

    const { ensureAdSenseScript } = await import("./google");
    ensureAdSenseScript();
    ensureAdSenseScript();

    expect(append).toHaveBeenCalledTimes(1);
    expect(script.async).toBe(true);
    expect(script.crossOrigin).toBe("anonymous");
    expect(script.src).toBe("https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7443237558968985");
  });

  it("opens Google revocation UI for European visitors without blocking ads", async () => {
    const showRevocationMessage = vi.fn();
    const callbacks = new Map<string, () => void>();
    vi.stubGlobal("window", {
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
      googlefc: {
        showRevocationMessage,
        callbackQueue: {
          push(entry: Record<string, () => void>) {
            const callback = Object.entries(entry).at(-1);
            if (callback) callbacks.set(...callback);
          },
        },
      },
      __tcfapi: ((_command, _version, callback) => callback({ cmpStatus: "loaded", gdprApplies: true }, true)) satisfies NonNullable<Window["__tcfapi"]>,
    });
    vi.stubGlobal("document", { querySelector: () => ({ tagName: "SCRIPT" }), head: { append: vi.fn() } });

    const { ensureAdSenseScript, getRevocationState, openPrivacySettings } = await import("./google");
    ensureAdSenseScript();
    callbacks.get("CONSENT_API_READY")?.();

    expect(getRevocationState()).toBe("available");
    expect(openPrivacySettings()).toBe(true);
    expect(showRevocationMessage).toHaveBeenCalledTimes(1);
  });

  it("falls back cleanly when revocation is unavailable outside regulated regions", async () => {
    const onUnavailable = vi.fn();
    const callbacks = new Map<string, () => void>();
    vi.stubGlobal("window", {
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
      googlefc: {
        callbackQueue: {
          push(entry: Record<string, () => void>) {
            const callback = Object.entries(entry).at(-1);
            if (callback) callbacks.set(...callback);
          },
        },
      },
      __tcfapi: ((_command, _version, callback) => callback({ cmpStatus: "loaded", gdprApplies: false }, true)) satisfies NonNullable<Window["__tcfapi"]>,
    });
    vi.stubGlobal("document", { querySelector: () => ({ tagName: "SCRIPT" }), head: { append: vi.fn() } });

    const { getRevocationState, openPrivacySettings, requestPrivacySettings } = await import("./google");
    requestPrivacySettings(onUnavailable);
    callbacks.get("CONSENT_API_READY")?.();

    expect(getRevocationState()).toBe("unavailable");
    expect(onUnavailable).toHaveBeenCalledTimes(1);
    expect(openPrivacySettings()).toBe(false);
  });

  it("falls back after timeout if Google CMP never initializes", async () => {
    vi.useFakeTimers();
    const onUnavailable = vi.fn();
    vi.stubGlobal("window", {
      setTimeout: globalThis.setTimeout,
      clearTimeout: globalThis.clearTimeout,
      googlefc: { callbackQueue: [] },
    });
    vi.stubGlobal("document", { querySelector: () => ({ tagName: "SCRIPT" }), head: { append: vi.fn() } });

    const { getRevocationState, requestPrivacySettings } = await import("./google");
    requestPrivacySettings(onUnavailable);
    vi.advanceTimersByTime(2500);

    expect(getRevocationState()).toBe("unavailable");
    expect(onUnavailable).toHaveBeenCalledTimes(1);
  });

  it("requires both production switches", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_ADSENSE_ENABLED", "true");
    vi.stubEnv("NEXT_PUBLIC_ADSENSE_GOOGLE_CMP_READY", "false");
    const { adMode, getAdPlacement } = await import("./config");
    expect(adMode).toBe("off");
    expect(getAdPlacement("home-after-browse")).toBeNull();
  });

  it("keeps formats separate and removes disabled or missing slot IDs", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_ADSENSE_ENABLED", "true");
    vi.stubEnv("NEXT_PUBLIC_ADSENSE_GOOGLE_CMP_READY", "true");
    vi.stubEnv("NEXT_PUBLIC_ADSENSE_DISABLED_SLOTS", "tier-after-ranks");
    vi.stubEnv("NEXT_PUBLIC_ADSENSE_SLOT_OVERRIDES", "teams-after-second=");
    const { adMode, getAdPlacement } = await import("./config");
    expect(adMode).toBe("live");
    expect(getAdPlacement("home-after-browse")).toEqual({ format: "horizontal", slot: "6498064854" });
    expect(getAdPlacement("guide-after-answer")).toEqual({ format: "article", slot: "2512707489" });
    expect(getAdPlacement("tier-after-ranks")).toBeNull();
    expect(getAdPlacement("teams-after-second")).toBeNull();
  });
});
