import { useMemo } from 'react';
import { RotateCcw, SlidersHorizontal, Trash2 } from 'lucide-react';
import { FOOD_CATEGORIES } from '../data/foodkeeper';
import { ActivityLogEntry, HouseholdProfile } from '../types';

interface SavingsViewProps {
  activityLog: ActivityLogEntry[];
  profile: HouseholdProfile;
  onUndoLog: (logId: string) => void;
  onOpenHouseholdModal: () => void;
  onResetDemoData: () => void;
  onClearAllData: () => void;
}

export function SavingsView({
  activityLog,
  profile,
  onUndoLog,
  onOpenHouseholdModal,
  onResetDemoData,
  onClearAllData,
}: SavingsViewProps) {
  const summary = useMemo(() => {
    const used = activityLog.filter((l) => l.action === 'used');
    const tossed = activityLog.filter((l) => l.action === 'tossed');

    const savedTotal = used.reduce((sum, l) => sum + l.estimatedPrice, 0);
    const wastedTotal = tossed.reduce((sum, l) => sum + l.estimatedPrice, 0);
    const totalActions = used.length + tossed.length;
    const rescueRate =
      totalActions > 0 ? Math.round((used.length / totalActions) * 100) : 100;

    // Conservative estimate: ~$3.50 food ≈ 0.8 lb food ≈ 1.9 lb CO2e avoided
    const estCo2AvoidedLbs = savedTotal * 0.54;

    return {
      savedTotal,
      wastedTotal,
      usedCount: used.length,
      tossedCount: tossed.length,
      rescueRate,
      estCo2AvoidedLbs,
    };
  }, [activityLog]);

  const categoryBreakdown = useMemo(() => {
    return FOOD_CATEGORIES.map((category) => {
      const entries = activityLog.filter((l) => l.category === category);
      const saved = entries
        .filter((e) => e.action === 'used')
        .reduce((s, e) => s + e.estimatedPrice, 0);
      const tossed = entries
        .filter((e) => e.action === 'tossed')
        .reduce((s, e) => s + e.estimatedPrice, 0);
      return { category, saved, tossed, total: saved + tossed };
    })
      .filter((row) => row.total > 0)
      .sort((a, b) => b.total - a.total);
  }, [activityLog]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 font-display">
            Savings & Waste Tracker
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Every item marked Used before spoilage adds directly to your household grocery savings.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenHouseholdModal}
          className="min-h-[40px] px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap self-start flex items-center gap-2"
        >
          <SlidersHorizontal className="w-4 h-4 text-slate-500" />
          Household: {profile.householdSize} · {profile.dietaryPreferences[0]}
        </button>
      </div>

      {/* 4 Quantitative Metric Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Money Saved</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            ${summary.savedTotal.toFixed(2)}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {summary.usedCount} items rescued
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Value Tossed</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            ${summary.wastedTotal.toFixed(2)}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {summary.tossedCount} items discarded
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Rescue Rate</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {summary.rescueRate}%
          </p>
          <p className="text-xs text-slate-500 mt-1">Share of logged groceries used</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Est. CO2e Avoided</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {summary.estCo2AvoidedLbs.toFixed(1)} lb
          </p>
          <p className="text-xs text-slate-500 mt-1">From rescued food volume</p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Category Breakdown */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 font-display">
              Rescued vs. Tossed by Category
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Spot which categories spoil most often so you can freeze or buy less next trip.
            </p>
          </div>

          {categoryBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Log items as Used or Tossed to see your category breakdown.
            </p>
          ) : (
            <div className="space-y-4">
              {categoryBreakdown.map((row) => {
                const savedPct = Math.round((row.saved / row.total) * 100);
                return (
                  <div key={row.category} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">
                        {row.category}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600">
                        <span className="text-emerald-700 font-semibold">
                          ${row.saved.toFixed(2)} saved
                        </span>
                        {row.tossed > 0 && (
                          <span> · ${row.tossed.toFixed(2)} tossed</span>
                        )}
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-red-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full"
                        style={{ width: `${savedPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onResetDemoData}
              className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              Restore Sample Fridge
            </button>
            <button
              type="button"
              onClick={onClearAllData}
              className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear All Data
            </button>
          </div>
        </section>

        {/* Activity Ledger */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 font-display">
              Recent Kitchen Log
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {activityLog.length} entries
            </span>
          </div>

          {activityLog.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No items logged yet. Tap Used or Tossed on your Use-It-First list.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {activityLog.map((entry) => {
                const dateLabel = new Date(entry.loggedAt).toLocaleDateString(
                  undefined,
                  { month: 'short', day: 'numeric' }
                );
                const isUsed = entry.action === 'used';

                return (
                  <div
                    key={entry.id}
                    className="px-6 py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {entry.itemName}
                      </p>
                      <p className="text-xs text-slate-500">
                        <span
                          className={
                            isUsed
                              ? 'text-emerald-700 font-medium'
                              : 'text-red-700 font-medium'
                          }
                        >
                          {isUsed ? 'Used' : 'Tossed'}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{entry.category}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">{dateLabel}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`text-sm font-mono tabular-nums font-semibold ${
                          isUsed ? 'text-emerald-700' : 'text-slate-600'
                        }`}
                      >
                        {isUsed ? '+' : '-'}${entry.estimatedPrice.toFixed(2)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUndoLog(entry.id)}
                        title="Undo and restore to inventory"
                        aria-label={`Undo ${entry.itemName}`}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
