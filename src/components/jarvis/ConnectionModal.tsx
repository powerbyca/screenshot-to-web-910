import { useEffect, useState } from "react";
import { AlertTriangle, ExternalLink, Loader2, PlugZap, Unplug } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useJarvis } from "@/store/jarvisStore";
import { checkLnaPermission, connectToPredator, disconnect, saveConfig } from "@/lib/jarvisBridge";
import type { ConnectionUrls } from "@/types/jarvis";
import { Pill } from "./primitives";

const URL_FIELDS: { key: keyof ConnectionUrls; label: string }[] = [
  { key: "gateway", label: "Hermes Gateway" },
  { key: "audio", label: "Audio API (hub único)" },
  { key: "bridge", label: "Jarvis OS Bridge" },
  { key: "omniroute", label: "OmniRoute Local Gateway" },
];

export function ConnectionModal() {
  const open = useJarvis((s) => s.ui.connectionModalOpen);
  const conn = useJarvis((s) => s.connection);
  const setUI = useJarvis((s) => s.setUI);
  const setUrls = useJarvis((s) => s.setUrls);
  const setConnection = useJarvis((s) => s.setConnection);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) void checkLnaPermission().then((p) => setConnection({ lnaPermission: p }));
  }, [open, setConnection]);

  const live = conn.status === "connected" || conn.status === "degraded";

  const onConnect = async () => {
    setBusy(true);
    try {
      await connectToPredator();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => setUI({ connectionModalOpen: o })}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-hairline bg-card sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="tracking-wide">Conexão Local · Acer Predator</DialogTitle>
          <DialogDescription>URLs ficam salvas neste navegador. Tokens ficam só na memória da aba.</DialogDescription>
        </DialogHeader>

        {conn.isEmbeddedIframe && (
          <div className="flex gap-2 rounded border border-carmine/50 bg-carmine/10 p-3 text-[12px] text-titanium">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-carmine" />
            <div>
              Você está dentro do iframe do editor. Navegadores bloqueiam acesso à rede local (LNA) em iframes de outra origem.
              Abra esta tela em uma <b>nova aba</b> ou rode localmente em <span className="telemetry">http://127.0.0.1:3100</span>.
              <a href={typeof window !== "undefined" ? window.location.href : "#"} target="_blank" rel="noreferrer" className="mt-1 flex items-center gap-1 text-gold underline">
                Abrir em nova aba <ExternalLink className="size-3" />
              </a>
            </div>
          </div>
        )}

        <div className="grid gap-3">
          {URL_FIELDS.map((f) => (
            <div key={f.key} className="grid gap-1">
              <Label htmlFor={`url-${f.key}`} className="text-[11px] text-label">{f.label}</Label>
              <Input
                id={`url-${f.key}`}
                className="telemetry text-[12px]"
                value={conn.urls[f.key]}
                onChange={(e) => setUrls({ [f.key]: e.target.value })}
                onBlur={saveConfig}
              />
            </div>
          ))}
          <div className="grid gap-1">
            <Label htmlFor="bearer" className="text-[11px] text-label">Token Bearer (API_SERVER_KEY)</Label>
            <Input
              id="bearer"
              type="password"
              autoComplete="off"
              className="telemetry text-[12px]"
              value={conn.bearerToken ?? ""}
              onChange={(e) => setConnection({ bearerToken: e.target.value || null })}
            />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="audiokey" className="text-[11px] text-label">Chave Audio API (AUDIO_API_KEY)</Label>
            <Input
              id="audiokey"
              type="password"
              autoComplete="off"
              className="telemetry text-[12px]"
              value={conn.audioApiKey ?? ""}
              onChange={(e) => setConnection({ audioApiKey: e.target.value || null })}
            />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="gmapskey" className="text-[11px] text-label">Chave Google Maps (opcional · BYOK futura)</Label>
            <Input
              id="gmapskey"
              type="password"
              autoComplete="off"
              placeholder="Não é usada hoje — o globo roda a $0,00 sem chave"
              className="telemetry text-[12px]"
              value={conn.googleMapsKey ?? ""}
              onChange={(e) => setConnection({ googleMapsKey: e.target.value || null })}
              onBlur={saveConfig}
            />
          </div>
          <div className="flex items-start gap-3 rounded border border-hairline p-3">
            <Switch
              id="persist"
              checked={conn.persistTokensInSession}
              onCheckedChange={(v) => {
                setConnection({ persistTokensInSession: v });
                setTimeout(saveConfig, 0);
              }}
            />
            <Label htmlFor="persist" className="text-[12px] leading-snug font-normal">
              Lembrar tokens e chaves nesta aba (sessionStorage). <span className="text-carmine">Aviso:</span> qualquer script desta origem poderá lê-los até fechar a aba.
            </Label>
          </div>
        </div>

        <div className="grid gap-2 rounded border border-hairline p-3 text-[12px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-label">Permissão rede local:</span>
            <Pill tone={conn.lnaPermission === "granted" ? "ok" : conn.lnaPermission === "denied" ? "error" : "muted"}>
              {conn.lnaPermission.toUpperCase()}
            </Pill>
            <span className="text-label">Gateway:</span>
            <Pill tone={conn.healthStatus ? (conn.status === "connected" ? "ok" : "amber") : "muted"}>{conn.healthStatus ?? "--"}</Pill>
            <span className="text-label">WebSocket:</span>
            <Pill tone={conn.wsConnected ? "ok" : "muted"}>{conn.wsConnected ? "ABERTO" : "--"}</Pill>
          </div>
          {conn.healthChecks.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {conn.healthChecks.map((c) => (
                <Pill key={c.name} tone={["ok", "healthy", "ready", "pass"].includes(c.status.toLowerCase()) ? "ok" : "error"}>
                  {c.name}: {c.status}
                </Pill>
              ))}
            </div>
          )}
          {conn.lastDiagnostic && (
            <div className={conn.lastDiagnostic.kind === "ok" ? "text-emerald" : "text-carmine"}>
              <span className="telemetry text-[10px] text-label">{conn.lastDiagnostic.target}</span>
              <div>{conn.lastDiagnostic.message}</div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setUI({ connectionModalOpen: false, bootPreview: true });
            }}
            className="text-[11px] text-label underline-offset-2 hover:text-gold hover:underline"
          >
            Prévia: Abertura Comercial Mini-Jarvis
          </button>
          <div className="flex gap-2">
            {live && (
              <button
                type="button"
                onClick={disconnect}
                className="inline-flex items-center gap-1.5 rounded border border-hairline px-3 py-2 text-[12px] text-label hover:text-titanium"
              >
                <Unplug className="size-4" /> Desconectar
              </button>
            )}
            <button
              type="button"
              onClick={onConnect}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded bg-amber px-3 py-2 text-[12px] font-semibold text-obsidian disabled:opacity-60"
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <PlugZap className="size-4" />}
              Conectar ao Predator
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
