import React from 'react';
import {
  BarChart3,
  TrendingDown,
  ShieldAlert,
  IndianRupee,
  Activity,
  CheckCircle2,
  Filter,
  FileDown,
  Layers,
  Sparkles,
} from 'lucide-react';
import { MunicipalStats, DetectionRecord } from '../types';

interface AnalyticsViewProps {
  stats: MunicipalStats | null;
  detections: DetectionRecord[];
  onExportCsv: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  stats,
  detections,
  onExportCsv,
}) => {
  if (!stats) {
    return (
      <div className="p-8 text-center text-slate-400">
        Loading municipal road analytics...
      </div>
    );
  }

  const {
    totalDetections,
    pendingVerification,
    verifiedCount,
    repairedCount,
    rejectedCount,
    duplicatesFiltered,
    severityBreakdown,
    roadConditionIndex,
    roadConditionRating,
    monitoredDistanceKm,
    estimatedCostInr,
  } = stats;

  let ratingBadgeColor = 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
  if (roadConditionRating === 'CRITICAL' || roadConditionRating === 'POOR') {
    ratingBadgeColor = 'text-rose-400 bg-rose-500/10 border-rose-500/30';
  } else if (roadConditionRating === 'FAIR') {
    ratingBadgeColor = 'text-amber-400 bg-amber-500/10 border-amber-500/30';
  }

  // Corridors summary
  const corridors = [
    { name: 'Prakasam Barrage Approach Road', count: 1, condition: 'Good', rci: 88 },
    { name: 'Bandar Road (M.G. Road) - Governorpet', count: 2, condition: 'Fair', rci: 74 },
    { name: 'Benz Circle Underpass & Intersection', count: 3, condition: 'Critical', rci: 52 },
    { name: 'Ramavarappadu Ring - NH16 Interchange', count: 1, condition: 'Fair', rci: 79 },
    { name: 'Auto Nagar 100ft Road', count: 1, condition: 'Good', rci: 85 },
  ];

  return (
    <div className="space-y-6">
      {/* Top Municipal Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* RCI Score Card */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 shadow-xl relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Road Condition Index (RCI)
            </span>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${ratingBadgeColor}`}>
              {roadConditionRating}
            </span>
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-white tracking-tight">
              {roadConditionIndex}
            </span>
            <span className="text-xs text-slate-400">/ 100</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            Monitored over {monitoredDistanceKm} km of arterial roads in Vijayawada
          </p>
          <div className="w-full bg-slate-800 h-2 rounded-full mt-3 overflow-hidden">
            <div
              className={`h-full rounded-full ${
                roadConditionIndex > 75
                  ? 'bg-emerald-500'
                  : roadConditionIndex > 55
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
              style={{ width: `${roadConditionIndex}%` }}
            />
          </div>
        </div>

        {/* Deduplication Efficiency Card */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 shadow-xl relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Deduplication Savings
            </span>
            <span className="p-1 bg-amber-500/10 text-amber-400 rounded-lg">
              <Filter className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-amber-400 tracking-tight">
              {duplicatesFiltered}
            </span>
            <span className="text-xs text-slate-400">filtered</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            ~88% edge bandwidth &amp; server DB storage saved via 10m / 30s rule
          </p>
        </div>

        {/* Triage Status Breakdown */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 shadow-xl relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Work Order Status
            </span>
            <span className="p-1 bg-sky-500/10 text-sky-400 rounded-lg">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-sky-400 tracking-tight">
              {verifiedCount}
            </span>
            <span className="text-xs text-slate-400">verified / {pendingVerification} pending</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            {repairedCount} potholes successfully cold-patched &amp; repaired
          </p>
        </div>

        {/* Estimated Municipal Repair Budget */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 shadow-xl relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Estimated Repair Budget
            </span>
            <span className="p-1 bg-emerald-500/10 text-emerald-400 rounded-lg">
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-white tracking-tight">
              ₹{estimatedCostInr.toLocaleString('en-IN')}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            Based on VMC standard cold-mix bitumen rates
          </p>
        </div>
      </div>

      {/* Main Analytics Content: Severity Breakdown & Corridors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Severity Distribution */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 sm:p-6 shadow-xl">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-sm text-slate-100 flex items-center space-x-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>Pothole Severity Distribution</span>
            </h3>
            <span className="text-xs text-slate-400 font-mono">
              Total: {totalDetections}
            </span>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-red-400 font-semibold flex items-center space-x-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
                  <span>Critical Defect (Deep Crater &gt; 8cm)</span>
                </span>
                <span className="font-mono text-slate-200">
                  {severityBreakdown.critical} ({totalDetections > 0 ? Math.round((severityBreakdown.critical / totalDetections) * 100) : 0}%)
                </span>
              </div>
              <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-red-500 h-full rounded-full"
                  style={{
                    width: `${totalDetections > 0 ? (severityBreakdown.critical / totalDetections) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-orange-400 font-semibold flex items-center space-x-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                  <span>High Severity (Asphalt Cratering)</span>
                </span>
                <span className="font-mono text-slate-200">
                  {severityBreakdown.high} ({totalDetections > 0 ? Math.round((severityBreakdown.high / totalDetections) * 100) : 0}%)
                </span>
              </div>
              <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-orange-500 h-full rounded-full"
                  style={{
                    width: `${totalDetections > 0 ? (severityBreakdown.high / totalDetections) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-yellow-400 font-semibold flex items-center space-x-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-yellow-500" />
                  <span>Moderate (Surface Spalling / Fatigue Cracks)</span>
                </span>
                <span className="font-mono text-slate-200">
                  {severityBreakdown.moderate} ({totalDetections > 0 ? Math.round((severityBreakdown.moderate / totalDetections) * 100) : 0}%)
                </span>
              </div>
              <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-yellow-500 h-full rounded-full"
                  style={{
                    width: `${totalDetections > 0 ? (severityBreakdown.moderate / totalDetections) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-400 font-semibold flex items-center space-x-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-500" />
                  <span>Minor / Low Distress</span>
                </span>
                <span className="font-mono text-slate-200">
                  {severityBreakdown.low} ({totalDetections > 0 ? Math.round((severityBreakdown.low / totalDetections) * 100) : 0}%)
                </span>
              </div>
              <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-slate-500 h-full rounded-full"
                  style={{
                    width: `${totalDetections > 0 ? (severityBreakdown.low / totalDetections) * 100 : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Vijayawada Key Corridors Health Index */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 sm:p-6 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-sm text-slate-100 flex items-center space-x-2">
                <Layers className="w-4 h-4 text-sky-400" />
                <span>Vijayawada Road Corridors Health</span>
              </h3>
              <button
                onClick={onExportCsv}
                className="inline-flex items-center space-x-1 text-xs text-amber-400 hover:text-amber-300 font-semibold"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Export Report</span>
              </button>
            </div>

            <div className="space-y-3">
              {corridors.map((c, i) => (
                <div
                  key={i}
                  className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 flex items-center justify-between text-xs"
                >
                  <div>
                    <h4 className="font-semibold text-slate-200">{c.name}</h4>
                    <span className="text-[11px] text-slate-400">
                      {c.count} active reports • Condition: {c.condition}
                    </span>
                  </div>
                  <div className="text-right">
                    <span
                      className={`font-mono font-bold text-sm ${
                        c.rci > 80
                          ? 'text-emerald-400'
                          : c.rci > 65
                          ? 'text-amber-400'
                          : 'text-rose-400'
                      }`}
                    >
                      {c.rci} RCI
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 text-[11px] text-slate-400">
            Source: CivicSense Automated Mobile Fleet Telemetry • Vijayawada Municipal Corporation
          </div>
        </div>
      </div>
    </div>
  );
};
