import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { MetaOS } from "@/components/jarvis/MetaOS";
import { z } from "zod";

export const Route = createFileRoute("/")({
  validateSearch: z.object({ spaceFilter: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Jarvis Meta-OS · Power by CA" },
      { name: "description", content: "Palco fluido, telemetria à prova de foto e controle soberano da frota Power by CA." },
      { property: "og:title", content: "Jarvis Meta-OS · Power by CA" },
      { property: "og:description", content: "Palco fluido, telemetria à prova de foto e controle soberano da frota Power by CA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

/** Casca SSR estática e idêntica ao primeiro frame — sem dados, sem browser APIs. */
function StaticShell() {
  return (
    <div className="jarvis-atmosphere flex min-h-dvh items-center justify-center">
      <div className="size-24 rounded-full border border-amber/30" aria-hidden />
    </div>
  );
}

function Index() {
  return (
    <ClientOnly fallback={<StaticShell />}>
      <MetaOS />
    </ClientOnly>
  );
}
