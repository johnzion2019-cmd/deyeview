import { CO2_KG_PER_KWH, billEstimate, cycleSavings, cycleWindow, selfConsumptionPct } from "@/domain/billing";
import { estimateBatteryRuntime, type BatteryRuntime } from "@/domain/battery";
import { buildEarningsReport, dayEarnings, type DailyEarnings, type DayEarnings, type EarningsReport } from "@/domain/earnings";
import { formatPlantClock } from "@/domain/time";
import { plantHeroPeriod, type HeroPeriod } from "@/domain/hero";
import { buildPayback, type Payback } from "@/domain/payback";
import { buildPlantRecords, type PlantRecords } from "@/domain/records";
import { sumEnergy } from "@/domain/integrate";
import type { SolarForecast } from "@/domain/forecast";
import type { EnergyTotals, PlantProfile, PowerPoint, Sample } from "@/domain/types";

export type EnergySnapshot = {
  sample: Sample;
  now: number;
  today: EnergyTotals;
  days: Record<string, EnergyTotals>;
  months: Record<string, EnergyTotals>;
  /** Today's intraday power, oldest first. */
  series: PowerPoint[];
  showcase: boolean;
};

export type ForecastBundle = {
  forecast: SolarForecast;
  source: "open-meteo" | "on-device";
  tempC: number | null;
  weatherLabel: string | null;
};

export type DashboardModel = {
  sample: Sample;
  today: EnergyTotals;
  hero: HeroPeriod;
  clockLabel: string;
  showcase: boolean;
  runtime: BatteryRuntime;
  todayEarnings: DayEarnings;
  cycleEarnings: DayEarnings;
  cycleLabel: string;
  report: EarningsReport;
  chart: DailyEarnings[];
  records: PlantRecords;
  payback: Payback;
  forecast: SolarForecast;
  forecastSource: ForecastBundle["source"];
  weatherLabel: string | null;
  tempC: number | null;
  updatedAt: number;
  series: PowerPoint[];
  peak: { w: number; ts: number | null };
  co2Kg: number;
  selfConsumptionPct: number;
  cycle: CycleSummary;
};

export type CycleSummary = {
  label: string;
  daysElapsed: number;
  daysTotal: number;
  generatedKwh: number;
  importKwh: number;
  savings: number;
  bill: number;
  projectedBill: number;
  avgImportKwhPerDay: number;
  progressPct: number;
};

export function composeDashboard(profile: PlantProfile, snapshot: EnergySnapshot, forecast: ForecastBundle, updatedAt: number): DashboardModel {
  const report = buildEarningsReport({
    today: snapshot.today,
    tariff: profile.ratePerKwh,
    feedInRate: profile.feedInRate,
    now: snapshot.now,
    timeZone: profile.timeZone,
    liveDays: snapshot.days,
    liveMonths: snapshot.months,
  });
  const chart = report.daily.slice(-30);
  const bestSource = buildPlantRecords(report.daily, report.monthly);
  const averageSource = buildPlantRecords(chart, []);
  const records: PlantRecords = {
    bestDay: bestSource.bestDay,
    bestMonth: bestSource.bestMonth,
    average: averageSource.average,
  };
  const cycle = cycleWindow(snapshot.now, profile.timeZone, profile.billingCycleDay);
  const cycleRows = Object.entries(snapshot.days)
    .filter(([ymd]) => ymd >= cycle.startYmd && ymd <= cycle.todayYmd)
    .map(([, energy]) => energy);
  const cycleTotals = sumEnergy(cycleRows);
  const cycleEarnings = dayEarnings(cycleTotals, profile.ratePerKwh, profile.feedInRate);
  const bill = billEstimate(cycleTotals.importKwh, cycle.daysElapsed, cycle.daysTotal, profile.ratePerKwh);
  let peakW = 0;
  let peakTs: number | null = null;
  for (const point of [...snapshot.series, { ts: snapshot.sample.ts, pvW: snapshot.sample.pvW }]) {
    if (point.pvW > peakW) {
      peakW = point.pvW;
      peakTs = point.ts;
    }
  }
  const hero: HeroPeriod =
    profile.scene === "auto" ? plantHeroPeriod(snapshot.sample.ts, profile.timeZone) : profile.scene;
  return {
    sample: snapshot.sample,
    today: snapshot.today,
    hero,
    clockLabel: formatPlantClock(snapshot.now, profile.timeZone),
    showcase: snapshot.showcase,
    runtime: estimateBatteryRuntime({
      batteryKwh: profile.batteryKwh,
      soc: snapshot.sample.batterySoc,
      batteryW: snapshot.sample.batteryW,
      reserveSoc: profile.reserveSoc,
    }),
    todayEarnings: report.today,
    cycleEarnings,
    cycleLabel: cycle.label,
    report,
    chart,
    records,
    payback: buildPayback({
      systemCost: profile.systemCost,
      lifetimeTotal: report.lifetimeTotal,
      monthly: report.monthly,
      now: snapshot.now,
      timeZone: profile.timeZone,
    }),
    forecast: forecast.forecast,
    forecastSource: forecast.source,
    weatherLabel: forecast.weatherLabel,
    tempC: forecast.tempC,
    updatedAt,
    series: snapshot.series,
    peak: { w: peakW, ts: peakTs },
    co2Kg: snapshot.today.productionKwh * CO2_KG_PER_KWH,
    selfConsumptionPct: selfConsumptionPct(snapshot.today.productionKwh, snapshot.today.exportKwh),
    cycle: {
      label: cycle.label,
      daysElapsed: cycle.daysElapsed,
      daysTotal: cycle.daysTotal,
      generatedKwh: cycleTotals.productionKwh,
      importKwh: cycleTotals.importKwh,
      savings: cycleSavings(cycleTotals.productionKwh, profile.ratePerKwh),
      bill: bill.bill,
      projectedBill: bill.projectedBill,
      avgImportKwhPerDay: bill.avgImportKwhPerDay,
      progressPct: (cycle.daysElapsed / cycle.daysTotal) * 100,
    },
  };
}
