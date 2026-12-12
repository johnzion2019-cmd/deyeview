import { DeyeClient, dailyEnergyFromDeye, energyFromHistoryPoint, parseStationHistory, parseStationPower, sampleFromDeye, stationDailyHistoryRange, stationMonthlyHistoryRange } from "@/domain/deye";
import { emptyEnergy, mergeEnergyTotals } from "@/domain/integrate";
import { postDeye } from "@/platform/http";
import { zonedParts } from "@/domain/time";
import type { EnergyTotals, PlantProfile, PowerPoint, StoredToken } from "@/domain/types";
import type { EnergySnapshot } from "@/services/snapshot";

const INTRADAY_REFRESH_MS = 5 * 60_000;
let intradayCache: { key: string; at: number; points: PowerPoint[] } | null = null;

/** Keep today's chart filled between 5-minute station-history pulls with the 30 s live readings. */
function mergeSeries(base: PowerPoint[], point: PowerPoint): PowerPoint[] {
  const last = base[base.length - 1];
  if (last && point.ts <= last.ts) return base;
  return [...base, point];
}

export type LiveResult = {
  profile: PlantProfile;
  snapshot: EnergySnapshot;
};

export async function fetchLiveSnapshot(profile: PlantProfile): Promise<LiveResult> {
  let token: StoredToken | null = profile.token;
  const client = new DeyeClient(
    {
      region: profile.region,
      appId: profile.appId,
      appSecret: profile.appSecret,
      email: profile.email,
      password: profile.password,
      companyId: profile.companyId || undefined,
      deviceSn: profile.deviceSn,
      stationId: profile.stationId || undefined,
    },
    {
      get: () => token,
      set: (next) => {
        token = next;
      },
    },
    postDeye,
  );

  let stationId = profile.stationId;
  if (!stationId) {
    const devices = await client.deviceList();
    const match = devices.find((device) => device.sn.toLowerCase() === profile.deviceSn.toLowerCase());
    if (match?.stationId) stationId = String(match.stationId);
    if (!stationId) {
      const stations = await client.stationList();
      if (stations.length === 1) stationId = String(stations[0].id);
    }
  }

  const deviceBody = await client.deviceLatest(profile.deviceSn);
  let stationBody: Record<string, unknown> | null = null;
  if (stationId) {
    try {
      stationBody = await client.stationLatest(Number(stationId));
    } catch {
      stationBody = null;
    }
  }
  const sample = sampleFromDeye(deviceBody, stationBody);
  const todayFromDevice = dailyEnergyFromDeye(deviceBody, stationBody);
  const days: Record<string, EnergyTotals> = {};
  const months: Record<string, EnergyTotals> = {};
  const now = Date.now();
  const todayYmd = zonedParts(now, profile.timeZone).ymd;

  if (stationId) {
    const range = stationDailyHistoryRange(now, profile.timeZone);
    try {
      const daily = await client.stationHistory(Number(stationId), 2, range.startAt, range.endAt);
      for (const row of parseStationHistory(daily, 2, profile.timeZone)) {
        if (row.grain === "day") days[row.period] = energyFromHistoryPoint(row);
      }
    } catch {
      /* A live reading is still useful if history is delayed. */
    }
    try {
      const monthsRange = stationMonthlyHistoryRange(now, profile.timeZone);
      const monthly = await client.stationHistory(Number(stationId), 3, monthsRange.startAt, monthsRange.endAt);
      for (const row of parseStationHistory(monthly, 3, profile.timeZone)) {
        if (row.grain === "month") months[row.period] = energyFromHistoryPoint(row);
      }
    } catch {
      /* Monthly history is optional. */
    }
  }

  let series: PowerPoint[] = [];
  if (stationId) {
    const key = `${stationId}|${todayYmd}`;
    if (!intradayCache || intradayCache.key !== key || now - intradayCache.at > INTRADAY_REFRESH_MS) {
      try {
        const frame = await client.stationHistory(Number(stationId), 1, todayYmd, todayYmd);
        intradayCache = { key, at: now, points: parseStationPower(frame) };
      } catch {
        /* The chart falls back to live readings collected this session. */
        intradayCache = { key, at: now, points: intradayCache?.key === key ? intradayCache.points : [] };
      }
    }
    const livePoint: PowerPoint = { ts: sample.ts, pvW: Math.max(0, sample.pvW), loadW: Math.max(0, sample.loadW), soc: sample.batterySoc };
    intradayCache.points = mergeSeries(intradayCache.points, livePoint);
    series = intradayCache.points;
  }

  const today = mergeEnergyTotals(todayFromDevice ?? days[todayYmd] ?? emptyEnergy(), days[todayYmd] ?? null);
  days[todayYmd] = today;

  return {
    profile: { ...profile, token, stationId },
    snapshot: {
      sample,
      now,
      today,
      days,
      months,
      series,
      showcase: false,
    },
  };
}
