import { describe, expect, it } from "vitest";
import { closeBlade, constrainBladePosition, emptyStage, focusBlade, openModule, parseStageCommand, resolveStage, stageOrdinalKey, stowBlade } from "@/lib/stage";

describe("palco fluido espacial", () => {
  it("recognizes only explicit minimize commands", () => {
    expect(parseStageCommand("esconde")).toBe("minimize");
    expect(parseStageCommand("Minimiza a interface!")).toBe("minimize");
    expect(parseStageCommand("explique como minimiza riscos")).toBeNull();
  });
  it("recognizes the cascade command", () => {
    expect(parseStageCommand("coloca em cascata")).toBe("cascade");
  });
  it("selects first, second and third open windows in stable opening order", () => {
    const st = openModule(openModule(emptyStage(), "mesa"), "brain");
    expect(parseStageCommand("traz o primeiro")).toBe(0);
    expect(parseStageCommand("traz o segundo")).toBe(1);
    expect(parseStageCommand("traz o terceiro")).toBe(2);
    expect(stageOrdinalKey(["map"], st, 0)).toBe("s:map");
    expect(stageOrdinalKey(["map"], st, 1)).toBe("m:mesa");
    expect(stageOrdinalKey(["map"], st, 2)).toBe("m:brain");
    expect(stageOrdinalKey([], stowBlade(st, "m:mesa"), 1)).toBeNull();
  });
  it("allows dragging to corners without losing the drag handle", () => {
    const rect = { left: 100, top: 100, width: 400 };
    const viewport = { width: 1280, height: 800 };
    expect(constrainBladePosition(500, 500, rect, viewport)).toEqual({ x: 500, y: 500 });
    expect(constrainBladePosition(-9999, -9999, rect, viewport)).toEqual({ x: -452, y: -100 });
    expect(constrainBladePosition(9999, 9999, rect, viewport)).toEqual({ x: 1132, y: 652 });
  });
  it("keeps exactly one blade in Foco Frontal and the rest in Cascata Lateral", () => {
    const st = openModule(openModule(emptyStage(), "mesa"), "brain");
    const view = resolveStage(["map1"], st);
    expect(view.focus).toBe("m:brain");
    expect(view.cascade).toEqual(["s:map1", "m:mesa"]);
    expect(view.stowed).toEqual([]);
  });

  it("clicking a cascade blade brings it to the front", () => {
    const st = focusBlade(openModule(emptyStage(), "mesa"), "s:map1");
    const view = resolveStage(["map1"], st);
    expect(view.focus).toBe("s:map1");
    expect(view.cascade).toEqual(["m:mesa"]);
  });

  it("Guardar moves a blade to the orbital tray and promotes another to the front", () => {
    const st = stowBlade(openModule(emptyStage(), "mesa"), "m:mesa");
    const view = resolveStage(["map1"], st);
    expect(view.stowed).toEqual(["m:mesa"]);
    expect(view.focus).toBe("s:map1");
    expect(resolveStage(["map1"], focusBlade(st, "m:mesa")).stowed).toEqual([]);
  });

  it("Fechar removes the blade and an empty stage has no focus", () => {
    const st = closeBlade(openModule(emptyStage(), "mesa"), "m:mesa");
    expect(resolveStage([], st)).toEqual({ focus: null, cascade: [], stowed: [] });
  });

  it("ignores stowed or focused keys whose surface no longer exists", () => {
    const view = resolveStage([], { modules: [], focus: "s:gone", stowed: ["s:gone"] });
    expect(view).toEqual({ focus: null, cascade: [], stowed: [] });
  });
});
