import { lazy, Suspense, useMemo } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { useJarvis } from "@/store/jarvisStore";
import { sendBridge } from "@/lib/jarvisBridge";
import { EYE_LAYERS } from "@/lib/mediaContract";
import type { EyeLayer } from "@/types/jarvis";
const SatelliteGlobe = lazy(() => import("../SatelliteGlobe"));
const LABELS: Record<EyeLayer, string> = { routes: "Rotas dos Bots Jarvis", flights: "Tráfego Aéreo (Voos)", ships: "Embarcações (Navios)", cameras: "Câmeras Públicas" };
export function EyeGlobeSpace() {
  const eye = useJarvis((s) => s.eye);
  const patch = useJarvis((s) => s.patchEye);
  const ready = useJarvis((s) => s.connection.wsConnected && (s.connection.status === "connected" || s.connection.status === "degraded"));
  const markers = useMemo(() => ready ? EYE_LAYERS.flatMap((layer) => eye.enabled[layer] ? eye.points[layer] : []) : [], [eye, ready]);
  const routes = useMemo(() => ready && eye.enabled.routes ? eye.points.routes : [], [ready, eye]);
  return <div className="eye-globe grid gap-3">
    <div className="flex flex-wrap gap-2" role="group" aria-label="Camadas Olho de Deus">
      {EYE_LAYERS.map((layer) => <button key={layer} type="button" aria-pressed={eye.enabled[layer]} onClick={() => {
        const enabled = { ...eye.enabled, [layer]: !eye.enabled[layer] };
        patch({ enabled });
        if (ready) sendBridge({ type: "eye_subscribe", layers: EYE_LAYERS.filter((l) => enabled[l]), sideEffect: false });
      }} className={`ctl h-11 rounded-full ${eye.enabled[layer] ? "ctl-voice text-gold" : "text-label"}`}>{LABELS[layer]}</button>)}
    </div>
    {EYE_LAYERS.some((layer) => eye.enabled[layer]) && <p role="status" className="telemetry text-xs text-label">{!ready ? "AGUARDANDO PONTE OLHO DE DEUS" : markers.length === 0 ? "Aguardando dados reais das camadas selecionadas" : "Camadas com dados da ponte"}</p>}
    <ClientOnly fallback={<p className="py-20 text-center text-label">Preparando Globo 3D…</p>}>
      <Suspense fallback={<p className="py-20 text-center text-label">Preparando Globo 3D…</p>}>
        <SatelliteGlobe center={[-49.1189, -15.3238]} zoom={2.4} markers={markers} routes={routes} hideFleet />
      </Suspense>
    </ClientOnly>
  </div>;
}
