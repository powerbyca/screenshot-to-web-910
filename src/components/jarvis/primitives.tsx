import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Zero Mock: `null` → `--`. */
export function fmt(v: number | null | undefined, digits = 0, suffix = ""): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "--";
  return `${v.toLocaleString("pt-BR", { minimumFractionDigits: digits, maximumFractionDigits: digits })}${suffix}`;
}

export function Panel({
  title,
  icon,
  right,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode;
  icon?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("glass flex min-w-0 flex-col rounded-lg", className)}>
      {title !== undefined && (
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-hairline px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            {icon && <span className="shrink-0 text-amber">{icon}</span>}
            <h3 className="min-w-0 text-[11px] leading-snug font-semibold tracking-[0.14em] text-label uppercase">{title}</h3>
          </div>
          {right && <div className="shrink-0">{right}</div>}
        </header>
      )}
      <div className={cn("min-h-0 flex-1 p-3", bodyClassName)}>{children}</div>
    </section>
  );
}

export function Metric({
  label,
  value,
  sub,
  tone = "default",
  className,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "ok" | "error" | "amber";
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="truncate text-[10px] tracking-[0.12em] text-label uppercase">{label}</div>
      <div
        className={cn(
          "telemetry truncate text-lg leading-tight font-semibold",
          tone === "ok" && "text-emerald",
          tone === "error" && "text-carmine",
          tone === "amber" && "text-gold",
          tone === "default" && "text-titanium",
        )}
      >
        {value}
      </div>
      {sub && <div className="telemetry truncate text-[10px] text-label">{sub}</div>}
    </div>
  );
}

export function StatusDot({ state, pulse }: { state: "online" | "error" | "idle" | "amber"; pulse?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-block size-2 shrink-0 rounded-full",
        state === "online" && "bg-emerald",
        state === "error" && "bg-carmine",
        state === "idle" && "bg-label/40",
        state === "amber" && "bg-amber",
        pulse && state === "online" && "animate-pulse-emerald",
      )}
    />
  );
}

export function Pill({ children, tone = "default", className }: { children: ReactNode; tone?: "default" | "ok" | "error" | "amber" | "muted"; className?: string }) {
  return (
    <span
      className={cn(
        "telemetry inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] leading-none whitespace-nowrap",
        tone === "default" && "border-hairline text-titanium",
        tone === "muted" && "border-hairline text-label",
        tone === "ok" && "border-emerald/40 text-emerald",
        tone === "error" && "border-carmine/50 text-carmine",
        tone === "amber" && "border-amber/50 text-gold",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function OfflineSeal({ compact }: { compact?: boolean }) {
  return (
    <span className="telemetry inline-flex items-center gap-1.5 rounded border border-amber/40 bg-amber/10 px-2 py-1 text-[10px] font-semibold tracking-wider whitespace-nowrap text-gold">
      <span className="size-1.5 rounded-full bg-amber" aria-hidden />
      {compact ? "PONTE OFFLINE" : "PONTE LOCAL OFFLINE — AGUARDANDO PREDATOR"}
    </span>
  );
}

export function Awaiting({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "telemetry flex items-center justify-center rounded border border-dashed border-hairline px-3 py-4 text-center text-[11px] tracking-wider text-label uppercase",
        className,
      )}
    >
      {children}
    </div>
  );
}
