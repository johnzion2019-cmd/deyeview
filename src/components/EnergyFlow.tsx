import { useEffect, useState, type ReactNode } from "react";
import { Battery, House, Moon, SunMedium, Zap } from "lucide-react";
import { HOUSE_DAY_SRC, HOUSE_NIGHT_SRC } from "@/config/chrome";
import { formatBatteryChip } from "@/domain/battery";
import { formatKw } from "@/domain/format";
import type { HeroPeriod } from "@/domain/hero";
import type { Sample, SceneMode } from "@/domain/types";
import { cn } from "@/lib/cn";

type Props = {
  sample: Sample;
  hero: HeroPeriod;
  scene: SceneMode;
  photo: string | null;
  showcase: boolean;
  onScene: (scene: SceneMode) => void;
};

function FlowNode({
  align,
  className,
  icon,
  tone,
  label,
  value,
  badge,
}: {
  align: "start" | "center" | "end";
  className: string;
  icon: ReactNode;
  tone: string;
  label: string;
  value: string;
  badge?: string;
}) {
  return (
    <div
      className={cn(
        "absolute flex max-w-[42%] flex-col text-center",
        align === "center" && "-translate-x-1/2 items-center",
        align === "start" && "items-start text-left",
        align === "end" && "items-end text-right",
        className,
      )}
    >
      <span className={cn("grid size-9 place-items-center rounded-full border border-white/40 shadow-lg backdrop-blur-md", tone)}>{icon}</span>
      <span className="mt-1 rounded-xl border border-white/25 bg-black/80 px-2 py-1 text-[10px] font-medium leading-tight text-white shadow-[0_4px_14px_rgba(0,0,0,0.55)] backdrop-blur-sm">
        {label}
        <span className="tabular mt-0.5 block text-xs font-semibold">{value}</span>
      </span>
      {badge ? <span className="mt-0.5 rounded-full bg-rose-500/90 px-1.5 py-0.5 text-[9px] font-semibold text-white">{badge}</span> : null}
    </div>
  );
}

export function EnergyFlow({ sample, hero, scene, photo, showcase, onScene }: Props) {
  const [motion, setMotion] = useState(true);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setMotion(!media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  const offGrid = sample.gridStatus === "off-grid";
  const batteryChip = formatBatteryChip(sample.batteryW, sample.batterySoc);
  const batteryFlow = batteryChip.state;
  const src = photo ?? (hero === "day" ? HOUSE_DAY_SRC : HOUSE_NIGHT_SRC);

  return (
    <section className="relative overflow-hidden rounded-3xl border border-white/10 shadow-[0_16px_40px_rgba(0,0,0,0.28)]" aria-label="Energy flow">
      <div className="relative aspect-[4/3] w-full">
        <img src={src} alt="Modern house with rooftop solar" className="absolute inset-0 h-full w-full object-cover object-center" />
      </div>
      <div className="absolute left-3 top-3 z-10 inline-flex rounded-full border border-white/25 bg-black/70 p-0.5 shadow-lg backdrop-blur-sm" role="group" aria-label="House scene">
        {(
          [
            { id: "auto" as const, label: "Auto" },
            { id: "day" as const, label: "Day", icon: <SunMedium className="size-3" /> },
            { id: "night" as const, label: "Night", icon: <Moon className="size-3" /> },
          ]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onScene(item.id)}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
              scene === item.id ? "bg-white/20 text-white" : "text-white/70",
            )}
            aria-pressed={scene === item.id}
            aria-label={item.id === "auto" ? "Automatic day or night house photo" : `Preview ${item.id} house photo`}
          >
            {"icon" in item ? item.icon : null}
            {item.label}
          </button>
        ))}
      </div>
      {showcase ? <span className="absolute right-3 top-3 z-10 rounded-full bg-black/50 px-2.5 py-1 text-[10px] text-white/80">Sunny preview</span> : null}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/30 via-black/5 to-black/40" />
      <svg viewBox="0 0 360 240" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        {motion ? (
          <>
            <path d="M180 50 C 180 105, 180 140, 180 168" fill="none" stroke="#f5d76e" strokeWidth="1.6" strokeDasharray="2 4" className="flow-dash" />
            <path d="M300 70 C 250 140, 210 165, 190 172" fill="none" stroke="#c4b5fd" strokeWidth="1.6" strokeDasharray="2 4" className="flow-dash" opacity={offGrid ? 0.25 : 0.9} />
            {batteryFlow === "discharging" ? (
              <path d="M72 188 C 115 188, 150 182, 168 174" fill="none" stroke="#3dd68c" strokeWidth="1.6" strokeDasharray="2 4" className="flow-dash" />
            ) : null}
            {batteryFlow === "charging" ? (
              <path d="M168 174 C 150 182, 115 188, 72 188" fill="none" stroke="#3dd68c" strokeWidth="1.6" strokeDasharray="2 4" className="flow-dash" />
            ) : null}
          </>
        ) : (
          <>
            <path d="M180 50 C 180 105, 180 140, 180 168" fill="none" stroke="#f5d76e" strokeWidth="1.6" strokeDasharray="2 4" />
            <path d="M300 70 C 250 140, 210 165, 190 172" fill="none" stroke="#c4b5fd" strokeWidth="1.6" strokeDasharray="2 4" opacity={offGrid ? 0.25 : 0.9} />
          </>
        )}
      </svg>
      <FlowNode
        align="center"
        className="left-1/2 top-[5%]"
        icon={<SunMedium className="size-4 text-amber-200" />}
        tone="bg-amber-400/25"
        label="PV Array"
        value={formatKw(sample.pvW)}
      />
      <FlowNode
        align="end"
        className="right-3 top-[12%]"
        icon={<Zap className="size-4 text-amber-200" />}
        tone="bg-amber-300/20"
        label="Grid"
        value={formatKw(Math.abs(sample.gridW))}
        badge={offGrid ? "Off-grid" : undefined}
      />
      <FlowNode
        align="start"
        className="bottom-[8%] left-3"
        icon={<Battery className="size-4 text-emerald-300" />}
        tone="bg-emerald-400/25"
        label={batteryChip.label}
        value={batteryChip.value}
      />
      <FlowNode
        align="center"
        className="bottom-[8%] left-1/2"
        icon={<House className="size-4 text-emerald-200" />}
        tone="bg-emerald-500/30"
        label="Home"
        value={formatKw(sample.loadW)}
      />
    </section>
  );
}
