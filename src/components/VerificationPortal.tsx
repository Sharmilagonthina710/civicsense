import React, { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  MapPin,
  ExternalLink,
  ShieldCheck,
  Send,
  FileCheck,
  Building,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { DetectionRecord } from '../types';

interface VerificationPortalProps {
  detections: DetectionRecord[];
  onVerify: (id: string, update: any) => Promise<void>;
  selectedDetection: DetectionRecord | null;
  setSelectedDetection: (d: DetectionRecord | null) => void;
}

export const VerificationPortal: React.FC<VerificationPortalProps> = ({
  detections,
  onVerify,
  selectedDetection,
  setSelectedDetection,
}) => {
  const [filterStatus, setFilterStatus] = useState<string>('pending_verification');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Form State for Active Modal / Drawer
  const [authority, setAuthority] = useState<string>('Vijayawada Municipal Corporation (VMC) - Circle 2');
  const [priority, setPriority] = useState<'P1-CRITICAL' | 'P2-HIGH' | 'P3-MODERATE' | 'P4-LOW'>('P1-CRITICAL');
  const [notes, setNotes] = useState<string>('');
  const [inspectorName, setInspectorName] = useState<string>('Officer S. Rao (VMC Roads Wing)');

  // Sync modal state when selectedDetection changes
  React.useEffect(() => {
    if (selectedDetection) {
      setAuthority(selectedDetection.assignedAuthority || 'Vijayawada Municipal Corporation (VMC) - Circle 2');
      setPriority(selectedDetection.priority || 'P1-CRITICAL');
      setNotes(selectedDetection.notes || '');
    }
  }, [selectedDetection]);

  const filteredList = detections.filter((d) => {
    if (filterStatus === 'all') return true;
    return d.status === filterStatus;
  });

  const handleAction = async (status: 'verified' | 'rejected' | 'repaired') => {
    if (!selectedDetection) return;
    setIsSubmitting(true);
    try {
      await onVerify(selectedDetection.id, {
        status,
        priority,
        assignedAuthority: authority,
        notes,
        reviewerName: inspectorName,
      });
      setSelectedDetection(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Stats */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 sm:p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="p-1.5 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-400">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <h2 className="text-lg font-bold text-slate-100">
              Human Verification & Municipal Triage Portal
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Step 6 of the CivicSense Pipeline. Validate AI detections from Edge YOLOv8, inspect bounding box snapshots, eliminate false positives, and dispatch official work orders to VMC and AP R&amp;B road crews.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center space-x-2 text-xs">
          <button
            onClick={() => setFilterStatus('pending_verification')}
            className={`px-3 py-1.5 rounded-xl font-medium transition-all ${
              filterStatus === 'pending_verification'
                ? 'bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/20'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Pending ({detections.filter((d) => d.status === 'pending_verification').length})
          </button>
          <button
            onClick={() => setFilterStatus('verified')}
            className={`px-3 py-1.5 rounded-xl font-medium transition-all ${
              filterStatus === 'verified'
                ? 'bg-sky-500 text-slate-950 font-bold shadow-md shadow-sky-500/20'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Verified ({detections.filter((d) => d.status === 'verified').length})
          </button>
          <button
            onClick={() => setFilterStatus('repaired')}
            className={`px-3 py-1.5 rounded-xl font-medium transition-all ${
              filterStatus === 'repaired'
                ? 'bg-emerald-500 text-slate-950 font-bold shadow-md shadow-emerald-500/20'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Repaired ({detections.filter((d) => d.status === 'repaired').length})
          </button>
          <button
            onClick={() => setFilterStatus('all')}
            className={`px-3 py-1.5 rounded-xl font-medium transition-all ${
              filterStatus === 'all'
                ? 'bg-slate-700 text-white font-bold'
                : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
            }`}
          >
            All ({detections.length})
          </button>
        </div>
      </div>

      {/* Grid of Detections */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredList.map((d) => {
          let sevColor = 'text-red-400 bg-red-500/10 border-red-500/30';
          if (d.severity === 'HIGH') sevColor = 'text-orange-400 bg-orange-500/10 border-orange-500/30';
          if (d.severity === 'MODERATE') sevColor = 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30';

          return (
            <div
              key={d.id}
              className="bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden shadow-lg hover:border-slate-700 transition-all flex flex-col justify-between"
            >
              <div>
                {/* Snapshot Thumbnail with bounding box indicator */}
                <div className="relative aspect-video bg-slate-950 border-b border-slate-800 group">
                  <img
                    src={d.snapshot}
                    alt={d.streetName}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-slate-950/80 backdrop-blur-md text-[10px] font-mono text-slate-200 border border-slate-700">
                    {d.id}
                  </div>
                  <div className={`absolute top-2 right-2 px-2 py-0.5 rounded text-[10px] font-bold border ${sevColor}`}>
                    {d.severity} • {Math.round(d.confidence * 100)}%
                  </div>
                  {d.dedupCount && d.dedupCount > 1 && (
                    <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-amber-500/90 text-slate-950 text-[10px] font-bold">
                      {d.dedupCount}x Reported
                    </div>
                  )}
                </div>

                {/* Card Content */}
                <div className="p-4 space-y-2">
                  <h3 className="font-semibold text-sm text-slate-100 line-clamp-1">
                    {d.streetName}
                  </h3>
                  <div className="flex items-center text-xs text-slate-400 font-mono space-x-1">
                    <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>{d.latitude.toFixed(5)}°N, {d.longitude.toFixed(5)}°E</span>
                  </div>
                  <p className="text-xs text-slate-300 line-clamp-2 bg-slate-950/40 p-2 rounded-lg border border-slate-800/80">
                    {d.notes || 'Awaiting triage verification.'}
                  </p>
                </div>
              </div>

              {/* Card Footer / Action */}
              <div className="p-4 pt-0">
                <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 text-xs">
                  <span className="text-[11px] font-medium text-slate-400">
                    Status: <span className="text-slate-200 uppercase font-semibold">{d.status.replace('_', ' ')}</span>
                  </span>
                  <button
                    onClick={() => setSelectedDetection(d)}
                    className="px-3 py-1.5 rounded-lg font-semibold bg-amber-500/15 text-amber-400 hover:bg-amber-500 hover:text-slate-950 border border-amber-500/30 transition-all text-xs"
                  >
                    Inspect & Triage
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {filteredList.length === 0 && (
        <div className="text-center py-12 bg-slate-900 rounded-2xl border border-slate-800 text-slate-400">
          <p className="text-sm">No pothole detections in this category.</p>
        </div>
      )}

      {/* Human Verification Modal Inspector */}
      {selectedDetection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/90 sticky top-0 z-10">
              <div className="flex items-center space-x-2">
                <span className="p-1.5 bg-amber-500/10 text-amber-400 rounded-lg border border-amber-500/20">
                  <ShieldCheck className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-100 flex items-center space-x-2">
                    <span>Defect Verification: {selectedDetection.id}</span>
                    <span className="text-xs px-2 py-0.5 rounded font-mono bg-slate-800 text-slate-300 border border-slate-700">
                      {selectedDetection.deviceId}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Corridor: {selectedDetection.streetName}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedDetection(null)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 space-y-5">
              {/* Snapshot View with AI Bounding Box */}
              <div className="relative aspect-video rounded-xl overflow-hidden border border-slate-700 bg-slate-950">
                <img
                  src={selectedDetection.snapshot}
                  alt={selectedDetection.streetName}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 px-3 py-1 rounded-lg bg-slate-950/80 backdrop-blur-md border border-slate-700 text-xs font-mono text-slate-200">
                  AI Model: {selectedDetection.telemetry?.detector || 'YOLOv8n'} (Conf: {Math.round(selectedDetection.confidence * 100)}%)
                </div>
                <div className="absolute bottom-3 right-3 px-3 py-1 rounded-lg bg-slate-950/80 backdrop-blur-md border border-slate-700 text-xs font-mono text-slate-300 flex items-center space-x-2">
                  <MapPin className="w-3.5 h-3.5 text-amber-400" />
                  <span>
                    {selectedDetection.latitude.toFixed(6)}°N, {selectedDetection.longitude.toFixed(6)}°E
                  </span>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${selectedDetection.latitude},${selectedDetection.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-amber-400 hover:underline inline-flex items-center ml-1"
                  >
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              {/* Triage Decision Form */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1.5">
                    Assigned Municipal Authority:
                  </label>
                  <select
                    value={authority}
                    onChange={(e) => setAuthority(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-slate-200 focus:ring-1 focus:ring-amber-500"
                  >
                    <option value="Vijayawada Municipal Corporation (VMC) - Circle 2">
                      Vijayawada Municipal Corporation (VMC) - Circle 2
                    </option>
                    <option value="AP Roads & Buildings (R&B) Dept - Vijayawada Division">
                      AP Roads &amp; Buildings (R&amp;B) Dept - Vijayawada
                    </option>
                    <option value="National Highways Authority of India (NHAI) - Unit AP-01">
                      National Highways Authority of India (NHAI)
                    </option>
                    <option value="APIIC Industrial Infrastructure Wing (Auto Nagar)">
                      APIIC Industrial Infrastructure (Auto Nagar)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1.5">
                    Repair Priority SLA:
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as any)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-slate-200 focus:ring-1 focus:ring-amber-500"
                  >
                    <option value="P1-CRITICAL">P1 - Emergency Repair (&lt; 24 Hours)</option>
                    <option value="P2-HIGH">P2 - High Priority (&lt; 72 Hours)</option>
                    <option value="P3-MODERATE">P3 - Scheduled Routine (&lt; 7 Days)</option>
                    <option value="P4-LOW">P4 - Low Severity / Monitor</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1.5 text-xs">
                  Reviewer Field Notes &amp; Repair Instructions:
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={3}
                  placeholder="e.g., Deep crater on slow lane near bus stop. Dispatched quick cold-patch truck."
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-xs text-slate-200 focus:ring-1 focus:ring-amber-500"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleAction('rejected')}
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-500/10 text-rose-400 hover:bg-rose-500 hover:text-white border border-rose-500/30 transition-all"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Reject (False Positive)</span>
                </button>

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleAction('repaired')}
                    className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500 hover:text-slate-950 border border-emerald-500/30 transition-all"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Mark Repaired</span>
                  </button>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleAction('verified')}
                    className="inline-flex items-center space-x-1.5 px-5 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20 transition-all"
                  >
                    <FileCheck className="w-4 h-4" />
                    <span>Verify &amp; Dispatch Work Order</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
