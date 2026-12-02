import { describe, expect, it } from "vitest";
import { detectPhantom, levelOf, normalizeAgent, prefixOf } from "@/lib/fleet";

describe("fleet rules", () => {
  it("recognises the 6 real prefixes and their levels", () => {
    expect(prefixOf("Ceo Holding")).toBe("Ceo");
    expect(levelOf("Ceo Holding", "Ceo")).toBe(0);
    expect(levelOf("Dir Engenharia", "Dir")).toBe(1);
    expect(levelOf("Sup Midia", "Sup")).toBe(2);
    expect(levelOf("Bot Video Ffmpeg", "Bot")).toBe(3);
    expect(levelOf("Cel Kivio", "Cel")).toBe(3);
    expect(levelOf("Ext Apify", "Ext")).toBe(3);
    expect(levelOf("Qa Inspetor Entregas Globais", "Qa")).toBe("audit");
    expect(levelOf("Dir Auditoria Grill", "Dir")).toBe("audit");
    expect(levelOf("Dir Autocorrecao Sre", "Dir")).toBe("audit");
  });

  it("drops agents without a real prefix (zero mock)", () => {
    expect(normalizeAgent({ name: "Random Helper" })).toBeNull();
    expect(normalizeAgent({ name: "Bot Flow Veo", status: "running" })?.status).toBe("running");
  });

  it("flags a phantom model outside the OmniRoute gateway", () => {
    const opts = [{ id: "kimi-k3.1-pro", label: "Kimi K3.1 Pro", gateway: "omniroute" }];
    expect(detectPhantom("Opus 4.6", opts)).toBe(true);
    expect(detectPhantom("kimi-k3.1-pro", opts)).toBe(false);
    expect(detectPhantom(null, opts)).toBe(false);
    expect(detectPhantom("Opus 4.6", [])).toBe(true);
  });
});
