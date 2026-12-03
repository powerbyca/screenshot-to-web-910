import { describe, expect, it } from "vitest";
import { closeBlade, emptyStage, focusBlade, openModule, resolveStage, stowBlade } from "@/lib/stage";

describe("palco fluido espacial", () => {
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
