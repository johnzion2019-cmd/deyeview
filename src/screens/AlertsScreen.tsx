import type { PlantProfile } from "@/domain/types";
import type { DashboardModel } from "@/services/snapshot";

export type DerivedAlert = {
  id: string;
  severity: "warning" | "critical";
  message: string;
};

export function deriveAlerts(profile: PlantProfile, model: DashboardModel | null, error: string | null): DerivedAlert[] {
  const alerts: DerivedAlert[] = [];
  if (error) {
    alerts.push({ id: "connection", severity: "critical", message: error });
  }
  if (model && !model.sample.online) {
    alerts.push({ id: "offline", severity: "critical", message: "The inverter is not reporting a live status." });
  }
  if (model?.sample.gridStatus === "off-grid") {
    alerts.push({ id: "off-grid", severity: "warning", message: "The plant is off-grid right now." });
  }
  if (model && model.sample.batterySoc <= profile.reserveSoc) {
    alerts.push({
      id: "low-battery",
      severity: "warning",
      message: `Battery is at ${Math.round(model.sample.batterySoc)}%, at or below the ${Math.round(profile.reserveSoc)}% reserve.`,
    });
  }
  return alerts;
}

export function AlertsScreen({
  alerts,
  error,
  onRefresh,
}: {
  alerts: DerivedAlert[];
  error: string | null;
  onRefresh: () => Promise<void>;
}) {
  return (
    <div className="space-y-3 px-4 pb-5 pt-[var(--sat)]">
      <div>
        <h1 className="text-2xl font-semibold">Alerts</h1>
        <p className="mt-1 text-sm text-muted">Low battery, grid outages, and connection problems on this phone.</p>
      </div>
      {error && !alerts.some((item) => item.id === "connection") ? <p className="rounded-2xl bg-clay/15 px-4 py-3 text-sm text-clay">{error}</p> : null}
      {alerts.length === 0 ? (
        <div className="rounded-3xl border border-white/10 bg-panel p-4 text-sm text-muted">No alerts right now.</div>
      ) : (
        <div className="space-y-2">
          {alerts.map((alert) => (
            <article key={alert.id} className="rounded-3xl border border-white/10 bg-panel p-4">
              <span
                className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                  alert.severity === "critical" ? "bg-rose-500/20 text-rose-200" : "bg-amber-400/15 text-amber-200"
                }`}
              >
                {alert.severity === "critical" ? "Critical" : "Warning"}
              </span>
              <p className="mt-2 text-sm">{alert.message}</p>
            </article>
          ))}
        </div>
      )}
      <button type="button" className="w-full text-center text-xs text-muted" onClick={() => void onRefresh()}>
        Refresh alerts
      </button>
    </div>
  );
}
