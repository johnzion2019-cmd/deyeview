import { Banknote, Check, Download, Thermometer, Wallet, Zap } from "lucide-react";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { CardShell } from "@/components/CardShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { batteryFlowLabel, batteryFlowState } from "@/domain/battery";
import { currencyByCode } from "@/domain/currencies";
import { buildEarningsCsv, csvFilename } from "@/domain/csv";
import { monthSavingsHeadline } from "@/domain/earnings";
import { formatKw, formatKwh, formatMoney } from "@/domain/format";
import { pvStringsFromSample } from "@/domain/pv-strings";
import { zonedParts } from "@/domain/time";
import type { PlantProfile, PowerPoint } from "@/domain/types";
import { cn } from "@/lib/cn";
import { haptic } from "@/platform/native";
import { shareCsv } from "@/platform/export-report";
import type { DashboardModel } from "@/services/snapshot";

type SectionProps = { model: DashboardModel; profile: PlantProfile };

function clockLabel(ts: number, timeZone: string, hour12 = true): string {
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit", hour12, hourCycle: hour12 ? undefined : "h23" }).format(new Date(ts));
  } catch {
    return new Date(ts).toLocaleTimeString();
  }
}

function Row({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="inline-flex items-center gap-2 text-muted">
        {icon}
        {label}
      </dt>
      <dd className="tabular font-medium">{value}</dd>
    </div>
  );
}

function Split({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className={cn("tabular font-medium", accent && "text-emerald-300")}>{value}</dd>
    </div>
  );
}

/* 1. Battery Details */
export function BatteryCard({ model, profile }: SectionProps) {
  const live = model.sample;
  const soc = Math.max(0, Math.min(100, live.batterySoc));
  const stored = (soc / 100) * profile.batteryKwh;
  const flow = batteryFlowState(live.batteryW);
  return (
    <CardShell title="Battery Details">
      <div className="flex items-center gap-4">
        <div className="relative h-36 w-[4.5rem] shrink-0" aria-hidden="true">
          <div className="absolute left-1/2 top-0 h-2 w-6 -translate-x-1/2 rounded-t-md bg-emerald-400" />
          <div className="absolute inset-x-0 bottom-0 top-2 overflow-hidden rounded-2xl border-2 border-emerald-400 bg-black/40">
            <div className="absolute inset-x-1 bottom-1 rounded-xl bg-emerald-400 transition-[height] duration-700" style={{ height: `${Math.max(6, soc)}%` }} />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="tabular text-4xl font-semibold leading-none text-white">{soc.toFixed(0)}%</div>
          <div className="mt-1 text-sm text-emerald-300">
            {formatKwh(stored)} kWh <span className="text-muted">of {formatKwh(profile.batteryKwh)} kWh</span>
          </div>
          <div className="mt-1 text-sm text-amber-200/90">{model.runtime.label}</div>
          <dl className="mt-3 space-y-1.5 text-sm">
            <Row icon={<Zap className="size-3.5 text-amber-300" />} label={batteryFlowLabel(flow)} value={flow === "idle" ? "0.00 kW" : formatKw(Math.abs(live.batteryW))} />
            <Row icon={<Zap className="size-3.5 text-sky-300" />} label="Voltage" value={live.batteryV != null ? `${live.batteryV.toFixed(2)} V` : "—"} />
            <Row icon={<span className="text-xs text-sky-300">∿</span>} label="Current" value={live.batteryA != null ? `${Math.abs(live.batteryA).toFixed(2)} A` : "—"} />
            <Row icon={<Thermometer className="size-3.5 text-rose-300" />} label="Temp" value={live.batteryTemp != null ? `${live.batteryTemp.toFixed(1)} °C` : "—"} />
          </dl>
        </div>
      </div>
    </CardShell>
  );
}

/* 2 + 3. Solar Strings, Peak Solar and CO₂ Avoided */
export function StringsCard({ model, profile }: SectionProps) {
  const strings = pvStringsFromSample(model.sample);
  return (
    <div className="flex flex-col gap-3">
      <CardShell title="Solar Strings">
        {strings.length === 0 ? (
          <div className="text-sm text-muted">No string data yet</div>
        ) : (
          <div className={cn("grid gap-3", strings.length >= 3 ? "grid-cols-3" : "grid-cols-2")}>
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
      </CardShell>
      <div className="grid grid-cols-2 gap-3">
        <CardShell>
          <div className="text-xs text-muted">Peak Solar</div>
          <div className="tabular mt-1 text-2xl font-semibold">{(model.peak.w / 1000).toFixed(1)} kW</div>
          <div className="text-xs text-muted">{model.peak.w > 0 && model.peak.ts != null ? clockLabel(model.peak.ts, profile.timeZone) : "No sun yet"}</div>
        </CardShell>
        <CardShell>
          <div className="text-xs text-muted">CO₂ Avoided</div>
          <div className="tabular mt-1 text-2xl font-semibold">{model.co2Kg.toFixed(1)} kg</div>
          <div className="text-xs text-muted">From today’s generation</div>
        </CardShell>
      </div>
    </div>
  );
}

/* 4. Daily target gauge */
export function ProductionGauge({ model, profile }: SectionProps) {
  const target = profile.dailyTargetKwh > 0 ? profile.dailyTargetKwh : 0;
  const pct = Math.max(0, Math.min(1, target > 0 ? model.today.productionKwh / target : 0));
  const length = Math.PI * 78;
  return (
    <CardShell title="Daily Target" aside={`${Math.round(pct * 100)}%`}>
      <div className="relative mx-auto h-36 w-64 max-w-full">
        <svg viewBox="0 0 200 120" className="h-full w-full" role="img" aria-label={`${formatKwh(model.today.productionKwh)} of ${formatKwh(target)} kWh target`}>
          <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="14" strokeLinecap="round" />
          {pct > 0 ? (
            <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="#3dd68c" strokeWidth="14" strokeLinecap="round" strokeDasharray={`${length * pct} ${length}`} />
          ) : null}
        </svg>
        <div className="absolute inset-x-0 bottom-2 text-center">
          <div className="tabular text-3xl font-semibold">{formatKwh(model.today.productionKwh)} kWh</div>
          <div className="text-xs text-muted">/ {formatKwh(target)} kWh target</div>
        </div>
      </div>
      <dl className="mt-2 space-y-2 text-sm">
        <Split label="Self Consumption" value={`${model.selfConsumptionPct.toFixed(0)}%`} />
        <Split label="To Battery" value={`${formatKwh(model.today.chargeKwh)} kWh`} />
        <Split label="Grid Import" value={`${formatKwh(model.today.importKwh)} kWh`} />
        <Split label="Estimated Savings" value={formatMoney(model.todayEarnings.consumptionSavings, profile.currency)} accent />
      </dl>
    </CardShell>
  );
}

/** Even-stride downsample to about `max` points, always keeping the last one. */
export function downsample(points: PowerPoint[], max = 180): PowerPoint[] {
  if (points.length <= max) return points;
  const stride = points.length / max;
  const out: PowerPoint[] = [];
  for (let i = 0; i < max; i += 1) out.push(points[Math.floor(i * stride)]!);
  const last = points[points.length - 1]!;
  if (out[out.length - 1] !== last) out.push(last);
  return out;
}

/* 5. Solar vs Load (Today) */
export function SolarLoadChart({ model, profile }: SectionProps) {
  const points = useMemo(() => downsample(model.series), [model.series]);
  const last = points[points.length - 1];
  const W = 320;
  const H = 160;
  const padL = 30;
  const padR = 8;
  const padT = 8;
  const padB = 20;
  const t0 = points[0]?.ts ?? 0;
  const t1 = Math.max(t0 + 1, last?.ts ?? 1);
  const maxKw = Math.max(0.5, ...points.map((p) => Math.max(p.pvW, p.loadW) / 1000));
  const yMax = Math.ceil(maxKw * 2) / 2;
  const x = (ts: number) => padL + ((ts - t0) / (t1 - t0)) * (W - padL - padR);
  const y = (kw: number) => padT + (1 - kw / yMax) * (H - padT - padB);
  const path = (key: "pvW" | "loadW") => points.map((p, i) => `${i ? "L" : "M"}${x(p.ts).toFixed(1)} ${y(p[key] / 1000).toFixed(1)}`).join(" ");
  const yTicks = [0, yMax / 2, yMax];
  const xTicks = points.length > 1 ? [0, 0.25, 0.5, 0.75, 1].map((f) => t0 + f * (t1 - t0)) : [];
  return (
    <CardShell title="Solar vs Load (Today)" aside={last ? `Solar ${(last.pvW / 1000).toFixed(2)} · Load ${(last.loadW / 1000).toFixed(2)} kW` : undefined}>
      {points.length < 2 ? (
        <div className="grid h-44 place-items-center text-sm text-muted">Today’s power curve will appear after a few readings.</div>
      ) : (
        <>
          <svg viewBox={`0 0 ${W} ${H}`} className="h-44 w-full" role="img" aria-label="Solar and house load power today">
            {yTicks.map((tick) => (
              <g key={tick}>
                <line x1={padL} x2={W - padR} y1={y(tick)} y2={y(tick)} stroke="rgba(148,176,220,0.12)" />
                <text x={padL - 4} y={y(tick) + 3} textAnchor="end" fontSize="9" fill="#93a0bd">
                  {tick.toFixed(tick % 1 ? 1 : 0)}
                </text>
              </g>
            ))}
            {xTicks.map((ts, i) => (
              <text key={ts} x={x(ts)} y={H - 6} textAnchor={i === 0 ? "start" : i === xTicks.length - 1 ? "end" : "middle"} fontSize="9" fill="#93a0bd">
                {clockLabel(ts, profile.timeZone, false)}
              </text>
            ))}
            <path d={path("loadW")} fill="none" stroke="#fb7185" strokeWidth="2" strokeLinejoin="round" />
            <path d={path("pvW")} fill="none" stroke="#3dd68c" strokeWidth="2" strokeLinejoin="round" />
          </svg>
          <div className="mt-1 flex justify-center gap-4 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-[#3dd68c]" />Solar</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-[#fb7185]" />House Load</span>
            <span>kW</span>
          </div>
        </>
      )}
    </CardShell>
  );
}

/* 6 + 7. Earnings & Savings with Solar Payback */
export function EarningsCard({ model, profile, onProfile }: SectionProps & { onProfile: (profile: PlantProfile) => void }) {
  const { today, monthly, lifetimeTotal } = model.report;
  const daily = model.chart;
  const money = (value: number) => formatMoney(value, profile.currency);
  const todayYmd = zonedParts(model.updatedAt, profile.timeZone).ymd;
  const [view, setView] = useState<"day" | "month">("day");
  const defaultDay = daily[daily.length - 1]?.period ?? "";
  const defaultMonth = monthSavingsHeadline(monthly, todayYmd)?.headline.period ?? monthly[monthly.length - 1]?.period ?? "";
  const [selectedDay, setSelectedDay] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [exporting, setExporting] = useState(false);
  const dayPeriod = daily.some((item) => item.period === selectedDay) ? selectedDay : defaultDay;
  const monthPeriod = monthly.some((item) => item.period === selectedMonth) ? selectedMonth : defaultMonth;
  const day = daily.find((item) => item.period === dayPeriod);
  const month = monthly.find((item) => item.period === monthPeriod);
  const maxMonth = Math.max(1, ...monthly.map((item) => item.total));
  const maxDay = Math.max(1, ...daily.map((item) => item.total));

  async function exportCsv() {
    if (exporting) return;
    setExporting(true);
    try {
      await haptic("light");
      await shareCsv(csvFilename(todayYmd), buildEarningsCsv(model.report, profile.currency, profile.plantName));
    } catch {
      /* The share sheet was dismissed. */
    } finally {
      setExporting(false);
    }
  }

  const records = [
    {
      label: "Best Day",
      primary: model.records.bestDay ? model.records.bestDay.label : "—",
      secondary: model.records.bestDay ? `${formatKwh(model.records.bestDay.kwh)} kWh · ${money(model.records.bestDay.amount)}` : "No daily history yet",
    },
    {
      label: "30-Day Avg",
      primary: model.records.average ? `${formatKwh(model.records.average.kwh)} kWh` : "—",
      secondary: model.records.average ? `${money(model.records.average.amount)}/day` : "No daily history yet",
    },
    {
      label: "Best Month",
      primary: model.records.bestMonth ? model.records.bestMonth.label : "—",
      secondary: model.records.bestMonth ? money(model.records.bestMonth.amount) : "No monthly history yet",
    },
  ];

  const toggle = (option: "day" | "month") => (
    <button
      key={option}
      type="button"
      onClick={() => {
        setView(option);
        void haptic("light");
      }}
      className={cn("rounded-full px-3 py-1 capitalize", view === option ? "bg-emerald-500/20 text-emerald-300" : "text-muted")}
      aria-pressed={view === option}
    >
      {option}
    </button>
  );

  return (
    <CardShell
      title="Earnings & Savings"
      aside={
        <span className="inline-flex items-center gap-2">
          <span>{money(profile.ratePerKwh)}/kWh</span>
          <button
            type="button"
            onClick={() => void exportCsv()}
            disabled={exporting}
            className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-200 hover:bg-white/15 disabled:opacity-50"
          >
            <Download className="size-3" /> Export CSV
          </button>
        </span>
      }
    >
      <div className="text-[11px] font-semibold tracking-wide text-amber-300">TODAY&apos;S EARNINGS (DAY)</div>
      <div className="mt-1 flex items-end justify-between gap-3">
        <div>
          <div className="tabular text-3xl font-semibold text-emerald-300">{money(today.total)}</div>
          <div className="text-xs text-muted">Total Earnings Today</div>
        </div>
        <Wallet className="size-8 text-emerald-300/80" aria-hidden="true" />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-black/25 p-3">
          <div className="text-[11px] text-muted">Consumption Savings</div>
          <div className="tabular mt-1 text-lg font-semibold text-emerald-300">{money(today.consumptionSavings)}</div>
          <div className="mt-0.5 text-[11px] text-muted">{formatKwh(today.selfSuppliedKwh)} kWh saved today</div>
        </div>
        <div className="rounded-2xl bg-black/25 p-3">
          <div className="text-[11px] text-muted">Feed-In Earnings</div>
          <div className="tabular mt-1 text-lg font-semibold">{money(today.feedInEarnings)}</div>
          <div className="mt-0.5 text-[11px] text-muted">{formatKwh(today.exportKwh)} kWh exported</div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2">
        {records.map((item) => (
          <div key={item.label} className="min-w-0 rounded-2xl bg-black/25 px-3 py-3">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-amber-300">{item.label}</div>
            <div className="mt-1 truncate text-sm font-semibold">{item.primary}</div>
            <div className="mt-0.5 text-xs leading-snug text-muted">{item.secondary}</div>
          </div>
        ))}
      </div>

      <div className="my-4 h-px bg-white/10" />

      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="text-[11px] font-semibold tracking-wide text-amber-300">{view === "day" ? "DAILY EARNINGS" : "PAST MONTHLY EARNINGS"}</div>
        <div className="inline-flex rounded-full bg-white/8 p-0.5 text-xs font-semibold" role="group" aria-label="Earnings period">
          {toggle("day")}
          {toggle("month")}
        </div>
      </div>

      {view === "month" ? (
        <>
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="tabular text-3xl font-semibold">{money(lifetimeTotal)}</div>
              <div className="text-xs text-muted">Total Lifetime Earnings</div>
            </div>
            <Banknote className="size-8 text-amber-300/80" aria-hidden="true" />
          </div>
          <div className="mt-4 flex h-[76px] items-end gap-2">
            {monthly.map((item) => {
              const active = item.period === monthPeriod;
              return (
                <button
                  key={item.period}
                  type="button"
                  onClick={() => setSelectedMonth(item.period)}
                  className="flex min-w-0 flex-1 flex-col items-center gap-1"
                  aria-pressed={active}
                  aria-label={`${item.label} ${money(item.total)}`}
                >
                  <span className={cn("w-full rounded-t-lg transition-colors", active ? "bg-emerald-400" : "bg-emerald-400/35")} style={{ height: Math.max(8, Math.round((item.total / maxMonth) * 72)) }} />
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {monthly.map((item) => {
              const active = item.period === monthPeriod;
              return (
                <button
                  key={`${item.period}-pill`}
                  type="button"
                  onClick={() => setSelectedMonth(item.period)}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1 text-xs font-semibold tracking-wide",
                    active ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40" : "bg-white/8 text-muted",
                  )}
                  aria-pressed={active}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          {month ? (
            <div className="mt-4 rounded-2xl bg-black/25 p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm font-semibold">{month.label}</div>
                <div className="tabular text-lg font-semibold text-emerald-300">{money(month.total)}</div>
              </div>
              <dl className="mt-2 space-y-2 text-sm">
                <Split label="Consumption Savings" value={money(month.consumptionSavings)} accent />
                <Split label="Feed-In Earnings" value={money(month.feedInEarnings)} />
                <Split label="Total Earnings" value={money(month.total)} accent />
                <Split label="Energy used" value={`${formatKwh(month.loadKwh)} kWh`} />
                <Split label="Energy saved" value={`${formatKwh(month.selfSuppliedKwh)} kWh`} />
              </dl>
            </div>
          ) : null}
        </>
      ) : (
        <>
          {daily.length ? (
            <div className="mt-1 flex items-end gap-1 overflow-x-auto pb-1">
              {daily.map((item) => {
                const active = item.period === dayPeriod;
                return (
                  <button
                    key={item.period}
                    type="button"
                    onClick={() => setSelectedDay(item.period)}
                    className="flex w-6 shrink-0 flex-col items-center gap-1"
                    aria-pressed={active}
                    aria-label={`${item.label} ${money(item.total)}`}
                  >
                    <span className={cn("w-full rounded-t-md transition-colors", active ? "bg-emerald-400" : "bg-emerald-400/35")} style={{ height: Math.max(6, Math.round((item.total / maxDay) * 72)) }} />
                    <span className={cn("tabular text-[9px]", active ? "text-emerald-300" : "text-muted")}>{Number(item.period.slice(8, 10))}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-xs text-muted">Daily history will appear here once Deye Cloud day totals are available.</div>
          )}
          {day ? (
            <div className="mt-4 rounded-2xl bg-black/25 p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="text-sm font-semibold">{day.period === todayYmd ? `Today · ${day.label}` : day.label}</div>
                <div className="tabular text-lg font-semibold text-emerald-300">{money(day.total)}</div>
              </div>
              <dl className="mt-2 space-y-2 text-sm">
                <Split label="Consumption Savings" value={money(day.consumptionSavings)} accent />
                <Split label="Feed-In Earnings" value={money(day.feedInEarnings)} />
                <Split label="Total Earnings" value={money(day.total)} accent />
                <Split label="Energy saved" value={`${formatKwh(day.selfSuppliedKwh)} kWh`} />
              </dl>
            </div>
          ) : null}
          {daily.length ? (
            <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto overscroll-contain text-sm">
              {[...daily].reverse().map((item) => {
                const active = item.period === dayPeriod;
                return (
                  <li key={`${item.period}-row`}>
                    <button
                      type="button"
                      onClick={() => setSelectedDay(item.period)}
                      className={cn("flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2 text-left", active ? "bg-emerald-500/15 text-emerald-200" : "hover:bg-white/5")}
                    >
                      <span>
                        <span className="block font-medium text-white">{item.label}</span>
                        <span className="text-[11px] text-muted">{formatKwh(item.selfSuppliedKwh)} kWh saved</span>
                      </span>
                      <span className="tabular font-semibold text-emerald-300">{money(item.total)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
        </>
      )}

      <div className="my-4 h-px bg-white/10" />
      <PaybackCard model={model} profile={profile} onProfile={onProfile} />
    </CardShell>
  );
}

export function PaybackCard({ model, profile, onProfile }: SectionProps & { onProfile: (profile: PlantProfile) => void }) {
  const payback = model.payback;
  const code = currencyByCode(profile.currency).code;
  const money = (value: number) => formatMoney(value, profile.currency);
  const [cost, setCost] = useState("");
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasCost = profile.systemCost > 0;
  const paidOff = hasCost && payback.remaining <= 0;
  const showForm = !hasCost || editing;

  function saveCost(event: FormEvent | null, nextValue?: number) {
    event?.preventDefault();
    const value = nextValue ?? Number(cost.replace(/[,\s]/g, ""));
    if (!Number.isFinite(value) || value < 0) {
      setError(`Enter your system install cost in ${code}, or 0 to clear.`);
      return;
    }
    if (!hasCost && value <= 0) {
      setError(`Enter your system install cost in ${code}.`);
      return;
    }
    setError(null);
    setCost("");
    setEditing(false);
    void haptic("light");
    onProfile({ ...profile, systemCost: value });
  }

  return (
    <div className="rounded-2xl border border-amber-400/20 bg-gradient-to-br from-amber-500/10 to-emerald-500/5 p-4">
      <div className="text-[11px] font-semibold tracking-wide text-amber-300">SOLAR PAYBACK (ROI)</div>
      <div className="mt-2 text-xs text-muted">Total Saved So Far</div>
      <div className="tabular text-3xl font-semibold text-amber-100">{money(payback.totalSaved)}</div>
      {hasCost && !showForm ? (
        <>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-emerald-400 transition-[width] duration-700" style={{ width: `${Math.min(100, payback.paidOffPct)}%` }} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="min-w-0 rounded-2xl bg-black/25 px-3 py-3 text-center">
              <div className="text-[10px] uppercase tracking-wide text-muted">Paid Off</div>
              <div className="tabular mt-1 text-lg font-semibold">{payback.paidOffPct.toFixed(1)}%</div>
            </div>
            <div className="min-w-0 rounded-2xl bg-black/25 px-3 py-3 text-center">
              <div className="text-[10px] uppercase tracking-wide text-muted">Remaining</div>
              <div className="tabular mt-1 break-words text-base font-semibold leading-snug">{money(payback.remaining)}</div>
            </div>
            <div className="col-span-2 min-w-0 rounded-2xl bg-black/25 px-3 py-3 text-center">
              <div className="text-[10px] uppercase tracking-wide text-muted">Est. Break-Even</div>
              <div className="mt-1 whitespace-nowrap text-base font-semibold">{paidOff ? "Paid off" : (payback.breakEvenLabel ?? "—")}</div>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3 text-xs text-muted">
            <span>Install cost {money(profile.systemCost)}</span>
            <button
              type="button"
              className="underline-offset-2 hover:text-white hover:underline"
              onClick={() => {
                setCost(String(profile.systemCost));
                setEditing(true);
                setError(null);
              }}
            >
              Edit install cost
            </button>
          </div>
        </>
      ) : (
        <form className="mt-3 space-y-2" onSubmit={(event) => saveCost(event)}>
          <p className="text-sm text-muted">{hasCost ? `Update or clear your system install cost (${code})` : `Enter your system install cost (${code}) to track payback`}</p>
          <Input inputMode="decimal" placeholder="e.g. 250000" value={cost} onChange={(event) => setCost(event.target.value)} aria-label={`System install cost in ${code}`} />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm">Save</Button>
            {hasCost ? (
              <Button type="button" size="sm" variant="secondary" onClick={() => saveCost(null, 0)}>
                Clear
              </Button>
            ) : null}
            {editing ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setEditing(false);
                  setCost("");
                  setError(null);
                }}
              >
                Cancel
              </Button>
            ) : null}
          </div>
          {error ? <p className="text-xs text-rose-200">{error}</p> : null}
        </form>
      )}
    </div>
  );
}

function Progress({ pct }: { pct: number }) {
  const width = Math.max(0, Math.min(100, pct));
  return (
    <div className="mt-3">
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-emerald-400" style={{ width: `${width}%` }} />
      </div>
      <div className="mt-2 flex gap-1">
        {Array.from({ length: 12 }, (_, index) => (
          <span key={index} className={cn("h-1.5 flex-1 rounded-full", index / 12 < width / 100 ? "bg-emerald-400" : "bg-white/15")} />
        ))}
      </div>
    </div>
  );
}

/* 8. Monthly Savings and Est. Bill */
export function CycleCards({ model, profile }: SectionProps) {
  const money = (value: number) => formatMoney(value, profile.currency);
  const cycle = model.cycle;
  const header = `${cycle.label} · ${money(profile.ratePerKwh)}/kWh`;
  return (
    <div className="grid grid-cols-1 gap-3">
      <CardShell>
        <div className="text-[11px] font-semibold tracking-wide text-amber-300">MONTHLY SAVINGS</div>
        <div className="mt-1 text-right text-[11px] text-muted">{header}</div>
        <div className="tabular text-3xl font-semibold">{money(cycle.savings)}</div>
        <div className="text-xs text-muted">{formatKwh(cycle.generatedKwh)} kWh generated since cycle start</div>
        <Progress pct={cycle.progressPct} />
      </CardShell>
      <CardShell>
        <div className="text-[11px] font-semibold tracking-wide text-amber-300">EST. BILL</div>
        <div className="mt-1 text-right text-[11px] text-muted">{header}</div>
        <div className="tabular text-3xl font-semibold">{money(cycle.bill)}</div>
        <div className="text-xs text-muted">
          {formatKwh(cycle.importKwh)} kWh import · {cycle.daysElapsed} {cycle.daysElapsed === 1 ? "day" : "days"}
        </div>
        <div className="mt-1 text-xs text-orange-300">
          Prediction: {money(cycle.projectedBill)} (avg {cycle.avgImportKwhPerDay.toFixed(1)} kWh/day)
        </div>
        <Progress pct={cycle.progressPct} />
      </CardShell>
    </div>
  );
}

/* 9. System Health */
export function HealthCard({ model, profile, error, alertCount }: SectionProps & { error: string | null; alertCount: number }) {
  const live = model.sample;
  const connection = profile.mode === "demo" ? "Demo feed" : error ? "Needs a check" : "Connected";
  const healthy = live.online && alertCount === 0 && !error;
  const tempOk = live.batteryTemp == null || live.batteryTemp < 55;
  return (
    <CardShell
      title="System Health"
      aside={
        <span className={cn("rounded-full px-2 py-0.5 font-semibold", healthy ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-400/15 text-amber-200")}>
          {healthy ? "All systems normal" : "Needs attention"}
        </span>
      }
    >
      <ul className="space-y-2 text-sm">
        <HealthRow ok={live.online} label={`Inverter · ${(profile.ratedW / 1000).toFixed(1)} kW`} detail={`${formatKw(live.loadW)} load`} />
        <HealthRow
          ok={tempOk && live.batterySoc > profile.reserveSoc}
          label={`Battery · ${formatKwh(profile.batteryKwh)} kWh`}
          detail={`${live.batterySoc.toFixed(0)}% · ${live.batteryTemp != null ? `${live.batteryTemp.toFixed(1)}°C` : "—"}`}
        />
        <HealthRow ok label="Solar PV" detail={`${formatKw(live.pvW)} · peak ${(model.peak.w / 1000).toFixed(1)} kW`} />
        <HealthRow ok={connection !== "Needs a check"} label="Deye Connection" detail={connection} />
      </ul>
      <div className="mt-3 text-right text-[11px] text-muted">Updated {clockLabel(model.updatedAt, profile.timeZone)}</div>
    </CardShell>
  );
}

function HealthRow({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return (
    <li className="flex items-center justify-between gap-3">
      <span className="inline-flex min-w-0 items-center gap-2">
        <Check className={cn("size-4 shrink-0", ok ? "text-emerald-400" : "text-amber-300")} />
        <span className="truncate">{label}</span>
      </span>
      <span className="tabular shrink-0 text-xs text-muted">{detail}</span>
    </li>
  );
}
