import { useState } from "react";
import { CardShell } from "@/components/CardShell";
import { Button } from "@/components/ui/button";
import { formatKwh, formatMoney } from "@/domain/format";
import { csvFilename, buildEarningsCsv } from "@/domain/csv";
import { paybackProgressLabel } from "@/domain/payback";
import { zonedParts } from "@/domain/time";
import type { PlantProfile } from "@/domain/types";
import { shareCsv } from "@/platform/export-report";
import { haptic } from "@/platform/native";
import type { DashboardModel } from "@/services/snapshot";

export function HistoryScreen({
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
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  async function exportReport() {
    if (!model) return;
    setExporting(true);
    setExportError(null);
    try {
      const ymd = zonedParts(model.sample.ts, profile.timeZone).ymd;
      await shareCsv(csvFilename(ymd), buildEarningsCsv(model.report, profile.currency, profile.plantName));
      await haptic("success");
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Could not export the report.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-3 px-4 pb-5 pt-[var(--sat)]">
      <div>
        <h1 className="text-2xl font-semibold">History</h1>
        <p className="mt-1 text-sm text-muted">Thirty-day generation, records, and payback on this device.</p>
      </div>
      {error ? <p className="rounded-2xl bg-clay/15 px-4 py-3 text-sm text-clay">{error}</p> : null}
      {!model ? (
        <p className="text-sm text-muted">History will fill in after the first reading.</p>
      ) : (
        <>
          <CardShell title="30-day generation" aside={`${model.chart.length} days`}>
            {model.chart.length === 0 ? (
              <p className="text-sm text-muted">History will fill in after the first station sync.</p>
            ) : (
              <div className="flex h-28 items-end gap-[3px]" aria-label="Daily production">
                {model.chart.map((day) => {
                  const max = Math.max(...model.chart.map((item) => item.productionKwh), 0.1);
                  return (
                    <div key={day.period} className="flex h-full flex-1 items-end" title={`${day.label}: ${day.productionKwh.toFixed(1)} kWh`}>
                      <div className="w-full rounded-t bg-lime/85" style={{ height: `${Math.max(6, (day.productionKwh / max) * 100)}%` }} />
                    </div>
                  );
                })}
              </div>
            )}
          </CardShell>
          <div className="grid grid-cols-3 gap-2" aria-label="Records">
            <Record title="Best day" value={model.records.bestDay ? formatKwh(model.records.bestDay.kwh) : "—"} detail={model.records.bestDay?.label ?? "Waiting"} />
            <Record title="30-day avg" value={model.records.average ? formatKwh(model.records.average.kwh) : "—"} detail={model.records.average ? formatMoney(model.records.average.amount, profile.currency) : "Waiting"} />
            <Record title="Best month" value={model.records.bestMonth ? formatMoney(model.records.bestMonth.amount, profile.currency) : "—"} detail={model.records.bestMonth?.label ?? "Waiting"} />
          </div>
          <CardShell title="Solar payback" aside={model.payback.systemCost > 0 ? `${model.payback.paidOffPct.toFixed(0)}%` : undefined}>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-marigold" style={{ width: `${model.payback.paidOffPct}%` }} />
            </div>
            <p className="mt-3 text-sm text-muted">{paybackProgressLabel(model.payback)}</p>
            {model.payback.systemCost > 0 ? (
              <p className="mt-1 text-xs text-muted">
                Saved {formatMoney(model.payback.totalSaved, profile.currency)} of {formatMoney(model.payback.systemCost, profile.currency)}
              </p>
            ) : null}
          </CardShell>
          <Button className="w-full" variant="secondary" disabled={exporting} onClick={() => void exportReport()}>
            {exporting ? "Preparing report…" : "Export CSV report"}
          </Button>
          {exportError ? <p className="text-center text-sm text-clay">{exportError}</p> : null}
          <button type="button" className="w-full text-center text-xs text-muted" onClick={() => void onRefresh()}>
            Refresh history
          </button>
        </>
      )}
    </div>
  );
}

function Record({ title, value, detail }: { title: string; value: string; detail: string }) {
  return (
    <article className="rounded-3xl border border-white/10 bg-panel px-3 py-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-300">{title}</p>
      <p className="mt-1 text-sm font-semibold tabular">{value}</p>
      <p className="mt-1 truncate text-[11px] text-muted">{detail}</p>
    </article>
  );
}
