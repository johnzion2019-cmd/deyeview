import { Bell, ChartColumn, Cpu, LayoutDashboard, Settings } from "lucide-react";
import { cn } from "@/lib/cn";

export const APP_TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "history", label: "History", icon: ChartColumn },
  { id: "inverter", label: "Inverter", icon: Cpu },
  { id: "alerts", label: "Alerts", icon: Bell },
  { id: "settings", label: "Settings", icon: Settings },
] as const;

export type AppTab = (typeof APP_TABS)[number]["id"];

export function TabBar({
  tab,
  onTab,
  alertCount = 0,
}: {
  tab: AppTab;
  onTab: (tab: AppTab) => void;
  alertCount?: number;
}) {
  return (
    <nav className="z-40 shrink-0 border-t border-white/10 bg-[#070b14]/95 px-1 pb-[var(--sab)] pt-1 backdrop-blur" aria-label="Main">
      <div className="grid grid-cols-5">
        {APP_TABS.map((item) => {
          const active = tab === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTab(item.id)}
              className={cn(
                "relative flex flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[11px] text-muted",
                active && "bg-white/10 text-mist",
              )}
              aria-current={active ? "page" : undefined}
            >
              <Icon className="size-4" />
              {item.label}
              {item.id === "alerts" && alertCount > 0 ? (
                <span className="absolute right-2 top-0 grid min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] text-white">
                  {alertCount}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
