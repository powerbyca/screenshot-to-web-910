import { describe, expect, it } from "vitest";
import { formatBRL, parseCockpitSnapshot, portTone, renewalStatus, verdictTone } from "@/lib/snapshot";

const base = {
  mock_data: false,
  ram_free_mb: 9000,
  ram_total_mb: 32000,
  cuda_mib: 1200,
  wpa_rc: 0,
  ports_9: { "9377": "scale_to_zero", "8642": "open", "20128": "open", "3100": "open" },
  bloco_4_mesa_entregas: { entregas_aprovadas_count: 3, subpastas: ["A", "B", "C"] },
  bloco_1_factory_registry: { total_items: 492, comprovado_mp4: 41, instalado_aguardando_mp4: 428, skills_certificadas: 2, arquivos_readonly: 3 },
  bloco_2_kanban_db: { integrity_check: "ok", tasks: 12, task_events: 40, task_runs: 7 },
  bloco_3_auditoria_hardware: { pa02: "PASS_PA02_FIX", pa03: "PASS_PA03_0_ADVANCE", grill: "14/14 PASS", wpa_rc: 0, yamls_287: 287, camofox: { activeTabs: 0, browserRunning: false, crash_report_enabled: false } },
  bloco_5_financeiro_e_cotas: { valor_a_receber_brl: 0, tempo_medio_escopo_horas: 0, possibilidade_ganho_brl: 0 },
};

describe("cockpit_live_snapshot.json", () => {
  it("refuses a snapshot flagged mock_data = true", () => {
    const r = parseCockpitSnapshot({ ...base, mock_data: true });
    expect(r.ok).toBe(false);
  });

  it("refuses a file with none of the 5 blocks", () => {
    expect(parseCockpitSnapshot({ hello: 1 }).ok).toBe(false);
    expect(parseCockpitSnapshot([1, 2]).ok).toBe(false);
  });

  it("reads the 5 real blocks exactly as written", () => {
    const r = parseCockpitSnapshot(base);
    if (!r.ok) throw new Error(r.error);
    const s = r.snapshot;
    expect(s.registry).toMatchObject({ totalItems: 492, comprovadoMp4: 41, instaladoAguardandoMp4: 428, certifiedSkills: 2, readOnlyFiles: 3 });
    expect(s.mesa.count).toBe(3);
    expect(s.mesa.folders.map((f) => f.name)).toEqual(["A", "B", "C"]);
    expect(s.kanban).toMatchObject({ integrityCheck: "ok", tasks: 12, taskEvents: 40, taskRuns: 7 });
    expect(s.audit.statuses).toEqual(["PASS_PA02_FIX", "PASS_PA03_0_ADVANCE"]);
    expect(s.audit).toMatchObject({ grillVerdict: "14/14 PASS", wpaRc: 0, yamls: 287 });
    expect(s.audit.camofox).toEqual({ activeTabs: 0, browserRunning: false, crashReportEnabled: false });
    expect(s.telemetry.ports.find((p) => p.port === 9377)).toEqual({ port: 9377, name: "CamoFox", status: "scale_to_zero" });
  });

  it("keeps a real zero as R$ 0,00 and a missing value as --", () => {
    const r = parseCockpitSnapshot(base);
    if (!r.ok) throw new Error(r.error);
    expect(formatBRL(r.snapshot.finance.valorAReceberBrl)).toBe("R$ 0,00");
    const partial = parseCockpitSnapshot({ bloco_5_financeiro_e_cotas: {} });
    if (!partial.ok) throw new Error(partial.error);
    expect(partial.snapshot.finance.valorAReceberBrl).toBeNull();
    expect(formatBRL(null)).toBe("--");
    expect(partial.snapshot.present.kanban).toBe(false);
    expect(partial.snapshot.registry.totalItems).toBeNull();
  });

  it("colours scale_to_zero amber, open emerald and closed carmine", () => {
    expect(portTone("scale_to_zero")).toBe("amber");
    expect(portTone("open")).toBe("ok");
    expect(portTone("closed")).toBe("error");
    expect(portTone(null)).toBe("muted");
    expect(verdictTone("14/14 PASS")).toBe("ok");
    expect(verdictTone("13/14 PASS")).toBe("error");
  });

  it("renews on day 13 and warns on days 10 to 12 only", () => {
    expect(renewalStatus(new Date(2026, 11, 9)).alert).toBe(false);
    expect(renewalStatus(new Date(2026, 11, 10))).toMatchObject({ alert: true, daysLeft: 3 });
    expect(renewalStatus(new Date(2026, 11, 12))).toMatchObject({ alert: true, daysLeft: 1 });
    expect(renewalStatus(new Date(2026, 11, 13))).toMatchObject({ alert: false, dueToday: true, daysLeft: 0 });
    expect(renewalStatus(new Date(2026, 11, 14))).toMatchObject({ alert: false, daysLeft: 30 });
  });
});
