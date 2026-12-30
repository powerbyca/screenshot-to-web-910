import { describe, expect, it } from "vitest";
import { applyEnvelope, dispatchAction, parseEnvelope, patchAtPointer, resolveBinding } from "@/lib/a2uiEngine";

describe("A2UI 1.0 engine", () => {
  it("parses the 4 official envelopes", () => {
    expect(parseEnvelope({ createSurface: { surfaceId: "s1", catalogId: "c" } })?.kind).toBe("createSurface");
    expect(parseEnvelope({ updateComponents: { surfaceId: "s1", components: [{ id: "root", component: "ChartSurface" }] } })?.kind).toBe("updateComponents");
    expect(parseEnvelope({ updateDataModel: { surfaceId: "s1", path: "/a", value: 1 } })?.kind).toBe("updateDataModel");
    expect(parseEnvelope({ deleteSurface: { surfaceId: "s1" } })?.kind).toBe("deleteSurface");
    expect(parseEnvelope({ somethingElse: {} })).toBeNull();
  });

  it("resolves v1.0 @path, v0.9 path and @call bindings", () => {
    const dm = { user: { name: "CA" }, n: 42.5 };
    expect(resolveBinding({ "@path": "/user/name" }, dm)).toBe("CA");
    expect(resolveBinding({ path: "/n" }, dm)).toBe(42.5);
    expect(resolveBinding({ "@call": { name: "percent", args: [{ "@path": "/n" }] } }, dm)).toBe("42.5%");
  });

  it("applies JSON Pointer patches to the surface data model", () => {
    let st = applyEnvelope({ surfaces: {}, order: [] }, { kind: "createSurface", surfaceId: "s", catalogId: null, rootId: "root" }, 0);
    st = applyEnvelope(st, { kind: "updateDataModel", surfaceId: "s", path: "/items/0", op: "replace", value: "x" }, 0);
    expect(st.surfaces["s"]?.dataModel).toEqual({ items: ["x"] });
    expect(patchAtPointer({ a: { b: 1, c: 2 } }, "/a/b", "remove", null)).toEqual({ a: { c: 2 } });
    st = applyEnvelope(st, { kind: "deleteSurface", surfaceId: "s" }, 0);
    expect(st.order).toEqual([]);
  });

  it("Trava de Segurança: side-effect actions only emit a confirmation", () => {
    expect(dispatchAction("s", { name: "publicar" }, "1").kind).toBe("confirmation-required");
    expect(dispatchAction("s", { name: "publicar", sideEffect: true }, "1").kind).toBe("confirmation-required");
    expect(dispatchAction("s", { name: "expandir", sideEffect: false }, "1").kind).toBe("local");
  });
});
