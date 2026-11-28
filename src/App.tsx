import React, { useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { EdgeSimulator } from './components/EdgeSimulator';
import { GisMap } from './components/GisMap';
import { VerificationPortal } from './components/VerificationPortal';
import { AnalyticsView } from './components/AnalyticsView';
import { PythonHub } from './components/PythonHub';
import { DetectionRecord, MunicipalStats, RouteData } from './types';

export default function App() {
  const [activeTab, setActiveTab] = useState<'map' | 'verify' | 'analytics' | 'python'>('map');
  const [detections, setDetections] = useState<DetectionRecord[]>([]);
  const [stats, setStats] = useState<MunicipalStats | null>(null);
  const [routeData, setRouteData] = useState<RouteData | null>(null);
  const [selectedDetection, setSelectedDetection] = useState<DetectionRecord | null>(null);
  const [externalTrigger, setExternalTrigger] = useState<number>(0);
  const [isDriving, setIsDriving] = useState<boolean>(true);
  const [currentCoord, setCurrentCoord] = useState<{
    lat: number;
    lng: number;
    streetName?: string;
    heading?: number;
  }>({
    lat: 16.5002,
    lng: 80.6475,
    streetName: 'Benz Circle (Bandar Road)',
    heading: 88,
  });

  // Fetch initial data from server API
  const fetchData = useCallback(async () => {
    try {
      const [detRes, statsRes, routeRes] = await Promise.all([
        fetch('/api/detections'),
        fetch('/api/stats'),
        fetch('/api/routes'),
      ]);

      if (detRes.ok) {
        const json = await detRes.json();
        if (json.data) setDetections(json.data);
      }

      if (statsRes.ok) {
        const json = await statsRes.json();
        if (json.data) setStats(json.data);
      }

      if (routeRes.ok) {
        const json = await routeRes.json();
        if (json.data) setRouteData(json.data);
      }
    } catch (err) {
      console.warn('API fetch warning (server may be starting):', err);
    }
  }, []);

  useEffect(() => {
    fetchData();
    // Poll updates every 6 seconds to capture any external Python simulator runs
    const interval = setInterval(fetchData, 6000);
    return () => clearInterval(interval);
  }, [fetchData]);

  // Handle new detection from the Edge Simulator
  const handlePotholeDetected = async (payload: any) => {
    try {
      const res = await fetch('/api/detections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (json.success) {
        // Refetch to update all state
        await fetchData();
        return {
          deduplicated: json.deduplicated || false,
          reason: json.message,
        };
      }
      return { deduplicated: false };
    } catch (err: any) {
      console.error('Failed to post detection:', err);
      return { deduplicated: false, reason: err.message };
    }
  };

  // Handle Verification & Triage update
  const handleVerify = async (id: string, update: any) => {
    try {
      const res = await fetch(`/api/detections/${id}/verify`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(update),
      });

      if (res.ok) {
        await fetchData();
      }
    } catch (err) {
      console.error('Failed to verify detection:', err);
    }
  };

  // Reset Demo Data
  const handleResetDemo = async () => {
    try {
      await fetch('/api/reset-demo', { method: 'POST' });
      await fetchData();
    } catch (err) {
      console.error('Failed to reset demo data:', err);
    }
  };

  // Export Work Orders CSV
  const handleExportCsv = () => {
    window.location.href = '/api/export';
  };

  const pendingCount = detections.filter((d) => d.status === 'pending_verification').length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Application Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        pendingCount={pendingCount}
        isDriving={isDriving}
        onInjectPothole={() => setExternalTrigger((prev) => prev + 1)}
        onResetDemo={handleResetDemo}
        onExportCsv={handleExportCsv}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {activeTab === 'map' && (
          <div className="space-y-6">
            {/* Split Screen: Left = Edge AI Dashcam, Right = GIS Map */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Left Column: Edge Device AI Simulator */}
              <EdgeSimulator
                routeData={routeData}
                onPotholeDetected={handlePotholeDetected}
                externalTrigger={externalTrigger}
              />

              {/* Right Column: Interactive Leaflet GIS Map */}
              <GisMap
                detections={detections}
                routeData={routeData}
                currentCoord={currentCoord}
                onSelectDetection={(d) => {
                  setSelectedDetection(d);
                  setActiveTab('verify');
                }}
              />
            </div>

            {/* Bottom Quick Triage Strip */}
            <div className="bg-slate-900 rounded-2xl border border-slate-800 p-4 shadow-xl">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center space-x-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                    Recent Pothole Telemetry &amp; Verification Queue ({detections.length} total)
                  </h3>
                </div>
                <button
                  onClick={() => setActiveTab('verify')}
                  className="text-xs text-amber-400 hover:text-amber-300 font-semibold"
                >
                  View All in Triage &rarr;
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {detections.slice(0, 4).map((d) => (
                  <div
                    key={d.id}
                    onClick={() => {
                      setSelectedDetection(d);
                      setActiveTab('verify');
                    }}
                    className="p-3 bg-slate-950/70 hover:bg-slate-800/80 rounded-xl border border-slate-800/90 cursor-pointer transition-all flex items-center space-x-3 group"
                  >
                    <img
                      src={d.snapshot}
                      alt={d.streetName}
                      className="w-14 h-11 object-cover rounded-lg border border-slate-700 shrink-0 bg-slate-900"
                    />
                    <div className="overflow-hidden text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-slate-200">{d.id}</span>
                        <span
                          className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${
                            d.severity === 'CRITICAL'
                              ? 'bg-red-500/15 text-red-400'
                              : d.severity === 'HIGH'
                              ? 'bg-orange-500/15 text-orange-400'
                              : 'bg-yellow-500/15 text-yellow-400'
                          }`}
                        >
                          {d.severity}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {d.streetName}
                      </p>
                      <div className="text-[10px] text-slate-500 font-mono">
                        Conf: {Math.round(d.confidence * 100)}% • {d.status.toUpperCase()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'verify' && (
          <VerificationPortal
            detections={detections}
            onVerify={handleVerify}
            selectedDetection={selectedDetection}
            setSelectedDetection={setSelectedDetection}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            stats={stats}
            detections={detections}
            onExportCsv={handleExportCsv}
          />
        )}

        {activeTab === 'python' && <PythonHub />}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950 py-4 text-center text-xs text-slate-500">
        <p>
          CivicSense – AI-Powered Smart Pothole Detection &amp; Road Monitoring System •
          Andhra Pradesh Road Safety Initiative
        </p>
      </footer>
    </div>
  );
}
