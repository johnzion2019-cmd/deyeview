import { CloudSun, RefreshCw, Settings, SunMedium } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { CardShell } from "@/components/CardShell";
import { DashboardAdBanner } from "@/components/DashboardAdBanner";
import { EnergyFlow } from "@/components/EnergyFlow";
import { PullToRefresh } from "@/components/PullToRefresh";
import { monthSavingsHeadline } from "@/domain/earnings";
import { formatAgo, formatKwh, formatMoney } from "@/domain/format";
import type { PlantProfile, SceneMode } from "@/domain/types";
import { formatPlantClock, plantGreeting, zonedParts } from "@/domain/time";
import { haptic } from "@/platform/native";
import type { DashboardModel } from "@/services/snapshot";

export function DashboardScreen({
  profile,
  model,
  error,
  loading,
  refreshing,
  secondsLeft,
  onProfile,
  onSettings,
  onConnect,
  onRefresh,
}: {
  profile: PlantProfile;
  model: DashboardModel | null;
  error: string | null;
  loading: boolean;
  refreshing: boolean;
  secondsLeft: number;
  onProfile: (profile: PlantProfile) => void;
  onSettings: () => void;
  onConnect: () => void;
  onRefresh: () => Promise<void>;
}) {
  const [span, setSpan] = useState<"day" | "month">("day");
  const [adReservePx, setAdReservePx] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const onAdReserve = useCallback((px: number) => setAdReservePx(px), []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function setScene(scene: SceneMode) {
    await haptic("light");
    onProfile({ ...profile, scene });
  }

  const greeting = plantGreeting(now, profile.timeZone);
  const clockLabel = formatPlantClock(now, profile.timeZone);
  const ago = model ? formatAgo(model.updatedAt, now) : "waiting";
  const liveLabel = profile.mode === "demo" ? "DEMO" : "LIVE";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="px-4 pt-[var(--sat)]">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{greeting}</h1>
          <div className="flex items-center gap-2">
            <button type="button" className="grid size-9 place-items-center rounded-full bg-white/8 hover:bg-white/15" onClick={onSettings} aria-label="Settings">
              <Settings className="size-4" />
            </button>
            <button type="button" className="grid size-9 place-items-center rounded-full bg-white/8 hover:bg-white/15" onClick={() => void onRefresh()} aria-label="Refresh">
              <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/80">
          <SunMedium className="size-3.5 text-amber-300" />
          <span className="font-semibold tracking-wide">{(profile.plantName || "Your plant").toUpperCase()}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 font-semibold text-emerald-300">
            <span className="size-1.5 rounded-full bg-emerald-400" />
            {liveLabel}
          </span>
          <span className="text-muted">· {ago}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="tabular">{secondsLeft > 0 ? `Next refresh in ${secondsLeft}s` : "Refreshing…"}</span>
          <span className="tabular text-mist">{clockLabel}</span>
        </div>
        <p className="mt-1 text-xs text-muted">{profile.city || "Your location"}</p>
        {profile.mode === "demo" ? (
          <button type="button" onClick={onConnect} className="mt-2 rounded-full bg-amber-300/15 px-3 py-1 text-xs font-medium text-amber-200">
            Demo Mode · Connect Inverter
          </button>
        ) : null}
      </header>
      <PullToRefresh onRefresh={onRefresh}>
        <div className={`space-y-3 px-4 py-3 ${adReservePx > 0 ? "pb-3" : "pb-4"}`}>
          {loading && !model ? <p className="py-16 text-center text-sm text-muted">Reading the roof…</p> : null}
          {error ? (
            <div className="rounded-3xl border border-clay/30 bg-clay/15 px-4 py-3 text-sm text-clay">
              <p>{error}</p>
              <button type="button" className="mt-2 font-medium underline" onClick={() => void onRefresh()}>
                Try again
              </button>
            </div>
          ) : null}
          {model ? (
            <>
              <EnergyFlow sample={model.sample} hero={model.hero} scene={profile.scene} photo={profile.housePhoto} showcase={model.showcase} onScene={(scene) => void setScene(scene)} />
              <ForecastCard model={model} />
              <EnergySummary model={model} />
              <SavingsCard model={model} profile={profile} now={now} span={span} onSpan={setSpan} />
              <p className="text-center text-[11px] leading-relaxed text-muted">
                {model.clockLabel}
                {model.weatherLabel ? ` · ${model.weatherLabel}` : ""}
                {model.sample.acV != null ? ` · ${model.sample.acV.toFixed(0)} V` : ""}
              </p>
            </>
          ) : null}
        </div>
      </PullToRefresh>
      <DashboardAdBanner reservePx={adReservePx} onReserve={onAdReserve} />
    </div>
  );
}

function ForecastCard({ model }: { model: DashboardModel }) {
  const days = [
    { title: "Today", day: model.forecast.today, temp: model.tempC },
    { title: "Tomorrow", day: model.forecast.tomorrow, temp: model.forecast.tomorrow.tempC },
  ];
  return (
    <CardShell title="Solar Forecast" aside="Est.">
      <div className="grid grid-cols-2 gap-3">
        {days.map((item) => (
          <div key={item.title} className="rounded-2xl bg-black/25 p-3">
            <div className="text-[11px] font-semibold tracking-wide text-amber-300">{item.title.toUpperCase()}</div>
            <div className="tabular mt-1 text-2xl font-semibold text-amber-100">
              {formatKwh(item.day.estKwh)} <span className="text-sm font-medium">kWh</span>
            </div>
            <div className="mt-1 text-xs text-muted">
              {item.day.label}
              {item.day.cloudCoverPct != null ? ` · ${Math.round(item.day.cloudCoverPct)}% cloud` : ""}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 inline-flex items-start gap-2 text-sm text-emerald-100/90">
        <CloudSun className="mt-0.5 size-4 shrink-0 text-amber-300" />
        <span>{model.forecast.tip}</span>
      </p>
    </CardShell>
  );
}

function EnergySummary({ model }: { model: DashboardModel }) {
  const tiles = [
    { label: "Generation", value: formatKwh(model.today.productionKwh) },
    { label: "To Battery", value: formatKwh(model.today.chargeKwh) },
    { label: "From Battery", value: formatKwh(model.today.dischargeKwh) },
    { label: "Consumption", value: formatKwh(model.today.loadKwh) },
    { label: "Import", value: formatKwh(model.today.importKwh) },
    { label: "Export", value: formatKwh(model.today.exportKwh) },
  ];
  return (
    <CardShell title="Energy Summary" aside="Today">
      <div className="grid grid-cols-3 gap-3">
        {tiles.map((tile) => (
          <div key={tile.label} className="text-center">
            <div className="tabular text-lg font-semibold leading-none">{tile.value}</div>
            <div className="text-[10px] text-muted">kWh</div>
            <div className="mt-1 text-[11px] text-white/70">{tile.label}</div>
          </div>
        ))}
      </div>
    </CardShell>
  );
}

function SavingsCard({
  model,
  profile,
  now,
  span,
  onSpan,
}: {
  model: DashboardModel;
  profile: PlantProfile;
  now: number;
  span: "day" | "month";
  onSpan: (span: "day" | "month") => void;
}) {
  const todayYmd = zonedParts(now, profile.timeZone).ymd;
  const monthView = monthSavingsHeadline(model.report.monthly, todayYmd);
  const amount = span === "day" ? model.todayEarnings.total : (monthView?.headline.total ?? model.cycleEarnings.total);
  const aside = span === "day" ? "Today" : (monthView?.headline.label ?? model.cycleLabel);
  return (
    <CardShell title="Savings" aside={aside}>
      <div className="flex items-center justify-between gap-3">
        <p className="tabular text-3xl font-semibold">{formatMoney(amount, profile.currency)}</p>
        <div className="flex rounded-full bg-black/25 p-1 text-xs" role="group" aria-label="Savings period">
          {(["day", "month"] as const).map((option) => (
            <button
              key={option}
              type="button"
              className={`rounded-full px-3 py-1.5 capitalize ${span === option ? "bg-primary text-primary-foreground" : "text-muted"}`}
              onClick={() => {
                onSpan(option);
                void haptic("light");
              }}
              aria-pressed={span === option}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
      {span === "day" ? (
        <p className="mt-2 text-sm text-muted">{formatKwh(model.todayEarnings.selfSuppliedKwh)} kWh kept off the grid today</p>
      ) : monthView ? (
        <div className="mt-2 space-y-1 text-sm text-muted">
          <p>
            {formatKwh(monthView.headline.loadKwh)} kWh used · {formatKwh(monthView.headline.selfSuppliedKwh)} kWh self-supplied
          </p>
          {monthView.headlineIsPrevious && monthView.current ? (
            <p className="text-xs">
              {monthView.current.label} so far · {formatMoney(monthView.current.total, profile.currency)} · {formatKwh(monthView.current.loadKwh)} kWh used
            </p>
          ) : null}
          {!monthView.headlineIsPrevious && monthView.previous ? (
            <p className="text-xs">
              {monthView.previous.label} · {formatMoney(monthView.previous.total, profile.currency)} · {formatKwh(monthView.previous.loadKwh)} kWh used
            </p>
          ) : null}
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted">
          {model.cycleLabel} · {formatKwh(model.cycleEarnings.selfSuppliedKwh)} kWh self-supplied
        </p>
      )}
      <p className="mt-1 text-xs text-muted">
        {formatMoney(profile.ratePerKwh, profile.currency)} / kWh
        {profile.feedInRate > 0 ? ` · feed-in ${formatMoney(profile.feedInRate, profile.currency)}` : ""}
      </p>
    </CardShell>
  );
}
