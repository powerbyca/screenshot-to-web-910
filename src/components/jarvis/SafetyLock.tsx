import { useState } from "react";
import { Check, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useJarvis } from "@/store/jarvisStore";
import { resolveApproval } from "@/lib/jarvisBridge";
import { Awaiting, Pill } from "./primitives";

function ApprovalButtons({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);
  const act = async (d: "approve" | "veto") => {
    setBusy(true);
    const msg = await resolveApproval(id, d);
    setBusy(false);
    if (msg) toast(msg);
  };
  return (
    <div className="flex shrink-0 gap-1.5">
      <button type="button" disabled={busy} onClick={() => act("approve")} className="inline-flex items-center gap-1 rounded bg-emerald px-3 py-1.5 text-[12px] font-semibold text-obsidian disabled:opacity-50">
        <Check className="size-3.5" /> APROVAR
      </button>
      <button type="button" disabled={busy} onClick={() => act("veto")} className="inline-flex items-center gap-1 rounded bg-carmine px-3 py-1.5 text-[12px] font-semibold text-titanium disabled:opacity-50">
        <X className="size-3.5" /> VETAR
      </button>
    </div>
  );
}

/**
 * Barra dedicada que acende sempre que há interrupt pendente.
 * Renderizada dentro do cabeçalho (logo abaixo da telemetria): nunca cobre a barra de comando nem o STOP.
 */
export function SafetyLock() {
  const approvals = useJarvis((s) => s.governance.approvals);
  const first = approvals[0];
  if (!first) return null;
  return (
    <div role="alert" className="border-t border-carmine/50 bg-obsidian/95">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <ShieldAlert className="size-5 shrink-0 text-carmine" />
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold text-titanium">{first.title}</div>
            <div className="telemetry truncate text-[10px] text-label">
              TRAVA DE SEGURANÇA · origem {first.source.toUpperCase()}
              {approvals.length > 1 ? ` · +${approvals.length - 1} na fila` : ""}
            </div>
          </div>
        </div>
        <ApprovalButtons id={first.id} />
      </div>
    </div>
  );
}

export function ApprovalsSheet() {
  const open = useJarvis((s) => s.ui.approvalsOpen);
  const approvals = useJarvis((s) => s.governance.approvals);
  const setUI = useJarvis((s) => s.setUI);
  return (
    <Sheet open={open} onOpenChange={(o) => setUI({ approvalsOpen: o })}>
      <SheetContent className="w-full border-hairline bg-card sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Trava de Segurança</SheetTitle>
          <SheetDescription>Nenhuma ação com efeito colateral roda sem a sua aprovação.</SheetDescription>
        </SheetHeader>
        <div className="mt-4 grid gap-2 px-4">
          {approvals.length === 0 && <Awaiting>Nenhuma aprovação pendente</Awaiting>}
          {approvals.map((a) => (
            <div key={a.id} className="grid gap-2 rounded border border-hairline p-3">
              <div className="flex items-center gap-2">
                <Pill tone="amber">{a.source.toUpperCase()}</Pill>
                <span className="telemetry text-[10px] text-label">{new Date(a.at).toLocaleTimeString("pt-BR")}</span>
              </div>
              <div className="text-[13px] font-semibold">{a.title}</div>
              {a.detail && <div className="text-[12px] text-label">{a.detail}</div>}
              <ApprovalButtons id={a.id} />
            </div>
          ))}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** Pedido local de aprovação (botões de espaços e A2UI). */
export function requestLocalApproval(title: string, payload?: unknown, source: "local" | "a2ui" = "local") {
  const s = useJarvis.getState();
  s.addApproval({ id: `ap-${Date.now().toString(36)}-${Math.floor(performance.now())}`, title, source, payload, at: Date.now() });
  toast("Enviado para a Trava de Segurança", { description: title });
}
