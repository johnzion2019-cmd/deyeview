import { CardShell } from "@/components/CardShell";
import { formatBatteryPower, batteryFlowLabel, batteryFlowState } from "@/domain/battery";
import { formatKw, formatKwh } from "@/domain/format";
import { pvStringsFromSample } from "@/domain/pv-strings";
import type { PlantProfile, Sample } from "@/domain/types";
import type { DashboardModel } from "@/services/snapshot";

function metric(value: number | null | undefined, digits: number, unit: string): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${value.toFixed(digits)} ${unit}`;
}

export function InverterScreen({
  profile,
  model,
  error,
  onRefresh,
}: {
  profile: PlantProfile;
  model: DashboardModel | null;
  error: string | null;
  onRefresh: () => Promise<void>;
}) {
  const live = model?.sample;
  const strings = live ? pvStringsFromSample(live) : [];
  return (
    <div className="space-y-3 px-4 pb-5 pt-[var(--sat)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Inverter</h1>
          <p className="mt-1 text-sm text-muted">
            {profile.deviceSn || "No serial yet"} · {(profile.ratedW / 1000).toFixed(1)} kW · {profile.batteryKwh.toFixed(1)} kWh battery
          </p>
        </div>
        {live ? (
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${live.online ? "bg-emerald-500/20 text-emerald-300" : "bg-rose-500/20 text-rose-200"}`}>
            {live.online ? "Online" : "Offline"}
          </span>
        ) : null}
      </div>
      {error ? <p className="rounded-2xl bg-clay/15 px-4 py-3 text-sm text-clay">{error}</p> : null}
      {!live ? (
        <p className="text-sm text-muted">Waiting for the first reading.</p>
      ) : (
        <>
          <CardShell title="Solar strings">
            {strings.length === 0 ? (
              <p className="text-sm text-muted">No string data yet.</p>
            ) : (
              <div className={`grid gap-3 ${strings.length >= 3 ? "grid-cols-3" : "grid-cols-2"}`}>
                {strings.map((row) => (
                  <div key={row.name} className="rounded-2xl bg-black/25 p-3">
                    <div className="text-xs text-muted">{row.name}</div>
                    <div className="tabular text-xl font-semibold">{row.watts != null ? formatKw(row.watts) : "—"}</div>
                    <div className="text-[11px] text-muted">
                      {row.volts != null ? `${row.volts.toFixed(1)} V` : "—"} · {row.amps != null ? `${row.amps.toFixed(2)} A` : "—"}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-3 text-sm text-muted">Array power {formatKw(live.pvW)}</p>
          </CardShell>
          <BatteryCard live={live} batteryKwh={profile.batteryKwh} runtime={model?.runtime.label ?? null} />
          <CardShell title="AC output">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <Field label="Voltage" value={metric(live.acV, 1, "V")} />
              <Field label="Frequency" value={metric(live.acHz, 2, "Hz")} />
              <Field label="Grid" value={live.gridStatus === "off-grid" ? "Off-grid" : "On-grid"} />
              <Field label="Grid power" value={formatKw(Math.abs(live.gridW))} />
              <Field label="Home load" value={formatKw(live.loadW)} />
              <Field label="Operating mode" value={live.operatingMode || "—"} />
            </dl>
          </CardShell>
          <button type="button" className="w-full text-center text-xs text-muted" onClick={() => void onRefresh()}>
            Refresh inverter
          </button>
        </>
      )}
    </div>
  );
}

function BatteryCard({ live, batteryKwh, runtime }: { live: Sample; batteryKwh: number; runtime: string | null }) {
  const stored = (live.batterySoc / 100) * batteryKwh;
  const flow = batteryFlowState(live.batteryW);
  return (
    <CardShell title="Battery details">
      <div className="flex items-center gap-4">
        <div className="relative h-36 w-[4.5rem] shrink-0">
          <div className="absolute left-1/2 top-0 h-2 w-6 -translate-x-1/2 rounded-t-md bg-emerald-400" />
          <div className="absolute inset-x-0 bottom-0 top-2 overflow-hidden rounded-2xl border-2 border-emerald-400 bg-black/40">
            <div className="absolute inset-x-1 bottom-1 rounded-xl bg-emerald-400" style={{ height: `${Math.max(6, Math.min(100, live.batterySoc))}%` }} />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="tabular text-4xl font-semibold leading-none">{Math.round(live.batterySoc)}%</div>
          <div className="mt-1 text-sm text-emerald-300">
            {formatKwh(stored)} kWh <span className="text-muted">of {formatKwh(batteryKwh)} kWh</span>
          </div>
          {runtime ? <div className="mt-1 text-sm text-amber-200/90">{runtime}</div> : null}
          <p className="mt-3 text-sm text-muted">
            {batteryFlowLabel(flow)} · {formatBatteryPower(live.batteryW)}
            {live.batteryV != null ? ` · ${live.batteryV.toFixed(1)} V` : ""}
          </p>
        </div>
      </div>
    </CardShell>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className="tabular mt-1 font-medium">{value}</div>
    </div>
  );
}
