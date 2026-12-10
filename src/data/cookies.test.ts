import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import catalogSource from "./catalog-source.json";
import {
  buffDefinitions,
  cookies,
  elementDefinitions,
  roleDefinitions,
  synergyBadgeImages,
  synergyDefinitions,
} from "./cookies";

describe("cookie catalog", () => {
  it("defines every requested combat field", () => {
    for (const cookie of cookies) {
      const record = cookie as unknown as Record<string, unknown>;
      expect(record.element, `${cookie.name} element`).toBeTypeOf("string");
      expect(record.role, `${cookie.name} role`).toBeTypeOf("string");
      expect(record.grantedSynergies, `${cookie.name} granted synergies`).toBeInstanceOf(Array);
      expect(record.receivedSynergies, `${cookie.name} received synergies`).toBeInstanceOf(Array);
      expect(record.buffs, `${cookie.name} buffs`).toBeInstanceOf(Array);
    }
  });

  it("keeps all current cookie IDs unique", () => {
    expect(cookies).toHaveLength(catalogSource.counts.cookies);
    expect(new Set(cookies.map(({ id }) => id)).size).toBe(cookies.length);
  });

  it("includes the latest Cookie additions", () => {
    expect(cookies.find(({ id }) => id === "cookie4013")?.name).toBe("Brightseeker Cookie");
    expect(cookies.find(({ id }) => id === "cookie0532")?.buffs).toEqual(["DEF Up", "Boss DMG Up"]);
    expect(cookies.find(({ id }) => id === "cookie4010")?.grantedSynergies).toEqual(["Multi-strike"]);
    expect(cookies.find(({ id }) => id === "chardonnay")).toMatchObject({
      name: "Chardonnay Cookie",
      rarity: "SSR",
      image: "/images/cookies/chardonnay.webp",
      element: "Grass",
      role: "Support",
      grantedSynergies: ["Multi-shot"],
      receivedSynergies: ["Projectile Speed"],
      buffs: ["CRIT Chance Up", "Knockback Resistance Up"],
    });
  });

  it("uses only declared taxonomy values", () => {
    for (const cookie of cookies) {
      expect(elementDefinitions[cookie.element]).toBeDefined();
      expect(roleDefinitions[cookie.role]).toBeDefined();
      cookie.grantedSynergies.forEach((value) => expect(synergyDefinitions[value]).toBeDefined());
      cookie.receivedSynergies.forEach((value) => expect(synergyDefinitions[value]).toBeDefined());
      cookie.buffs.forEach((value) => expect(buffDefinitions[value]).toBeDefined());
    }
  });

  it("matches imported identities and combat tags in the current snapshot", () => {
    for (const source of catalogSource.cookies) {
      const id = source.resourceKey === "cookie4011" ? "chardonnay" : source.resourceKey;
      expect(cookies.find((cookie) => cookie.id === id), id).toMatchObject({
        name: source.names.en,
        rarity: source.rarity,
        element: source.element,
        role: source.role,
        grantedSynergies: source.grantedSynergies,
        receivedSynergies: source.receivedSynergies,
      });
    }
    expect(cookies.filter(({ name }) => name === "Chardonnay Cookie")).toHaveLength(1);
    expect(cookies.find(({ id }) => id === "cookie4014")?.buffs).toEqual(["Shield", "Summon Skill Haste Up"]);
    expect(cookies.find(({ id }) => id === "cookie0677")?.buffs).toEqual(["Crowd Control Removal", "Healing"]);
    expect(cookies.find(({ id }) => id === "cookie0673")?.buffs).toEqual(["DEF Down"]);
    expect(cookies.find(({ id }) => id === "cookie0675")?.buffs).toEqual(["Move Speed Down", "ATK Down"]);
    expect(cookies.find(({ id }) => id === "cookie0060")?.buffs).toEqual(["CRIT DMG Up"]);
  });

  it("ships every referenced game image locally", () => {
    const images = [
      ...cookies.map(({ image }) => image),
      ...Object.values(elementDefinitions).map(({ image }) => image),
      ...Object.values(roleDefinitions).map(({ image }) => image),
      ...Object.values(synergyDefinitions).map(({ image }) => image),
      ...Object.values(synergyBadgeImages),
    ];
    for (const image of images) {
      expect(existsSync(join(process.cwd(), "public", image.replace(/^\//, ""))), image).toBe(true);
    }
  });
});
