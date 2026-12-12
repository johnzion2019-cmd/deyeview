import { describe, expect, it } from "vitest";
import { CO2_KG_PER_KWH, billEstimate, cycleSavings, selfConsumptionPct } from "@/domain/billing";
import { parseStationPower, sampleFromDeye } from "@/domain/deye";
import { DEMO_PROFILE, defaultDailyTargetKwh, normalizeProfile } from "@/domain/profile";
import { downsample } from "@/components/OverviewSections";
import { DemoEngine } from "@/services/demo-engine";
import { composeDashboard } from "@/services/snapshot";
import { onDeviceForecast } from "@/domain/weather";

describe("overview formulas (ported from Filosofo)", () => {
  it("self consumption is (prod - export) / prod, clamped", () => {
    expect(selfConsumptionPct(20, 5)).toBe(75);
    expect(selfConsumptionPct(0, 3)).toBe(0);
    expect(selfConsumptionPct(10, 20)).toBe(0);
  });
  it("cycle savings and bill estimate", () => {
    expect(cycleSavings(100, 12)).toBe(1200);
    const bill = billEstimate(50, 10, 30, 12);
    expect(bill.bill).toBe(600);
    expect(bill.avgImportKwhPerDay).toBe(5);
    expect(bill.projectedBill).toBe(1800);
    expect(CO2_KG_PER_KWH).toBe(0.583);
  });
});

describe("intraday power + battery details", () => {
  it("parses granularity-1 station history frames", () => {
    const points = parseStationPower({
      code: "1000000",
      stationDataItems: [
        { timeStamp: 1_765_500_600, generationPower: 2400, consumptionPower: 800, batterySOC: 61 },
        { timeStamp: 1_765_500_000, generationPower: 2000, consumptionPower: 900, batterySOC: 60 },
      ],
    });
    expect(points).toHaveLength(2);
    expect(points[0]!.pvW).toBe(2000);
    expect(points[1]!.soc).toBe(61);
  });
  it("maps battery current and temperature", () => {
    const sample = sampleFromDeye(
      {
        deviceDataList: [
          {
            dataList: [
              { key: "BatteryCurrent", value: "-12.5" },
              { key: "TemperatureBattery", value: "29.4" },
              { key: "SOC", value: "70" },
            ],
          },
        ],
      },
      null,
    );
    expect(sample.batteryA).toBe(-12.5);
    expect(sample.batteryTemp).toBe(29.4);
  });
  it("downsamples long series to ~180 points keeping the last", () => {
    const series = Array.from({ length: 1000 }, (_, i) => ({ ts: i, pvW: i, loadW: 0, soc: null }));
    const out = downsample(series);
    expect(out.length).toBeLessThanOrEqual(181);
    expect(out[out.length - 1]!.ts).toBe(999);
  });
});

describe("profile daily target", () => {
  it("defaults from rated power for older saved profiles", () => {
    const { dailyTargetKwh: _drop, ...old } = DEMO_PROFILE;
    const restored = normalizeProfile({ ...old, ratedW: 6000 });
    expect(restored?.dailyTargetKwh).toBe(defaultDailyTargetKwh(6000));
    expect(defaultDailyTargetKwh(6000)).toBe(24);
  });
});

describe("demo overview model", () => {
  it("builds series, peak, CO2 and cycle bill without errors", () => {
    const now = Date.now();
    const engine = new DemoEngine(DEMO_PROFILE, now);
    engine.tick(now + 30_000);
    const snapshot = engine.view(now + 30_000);
    expect(snapshot.series.length).toBeGreaterThan(1);
    const forecast = {
      forecast: onDeviceForecast(now, DEMO_PROFILE.timeZone, DEMO_PROFILE.ratedW),
      source: "on-device" as const,
      tempC: null,
      weatherLabel: null,
    };
    const model = composeDashboard(DEMO_PROFILE, snapshot, forecast, now);
    expect(model.peak.w).toBeGreaterThanOrEqual(0);
    expect(model.co2Kg).toBeCloseTo(snapshot.today.productionKwh * 0.583, 5);
    expect(model.cycle.daysTotal).toBeGreaterThan(27);
    expect(model.cycle.progressPct).toBeGreaterThan(0);
    expect(model.sample.batteryTemp).not.toBeNull();
  });
});
