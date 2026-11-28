import React from 'react';
import {
  Navigation2,
  CheckCircle2,
  BarChart3,
  Terminal,
  Activity,
  FileDown,
  RotateCcw,
  Sparkles,
  ShieldCheck,
  Radio,
} from 'lucide-react';

interface HeaderProps {
  activeTab: 'map' | 'verify' | 'analytics' | 'python';
  setActiveTab: (tab: 'map' | 'verify' | 'analytics' | 'python') => void;
  pendingCount: number;
  isDriving: boolean;
  onInjectPothole: () => void;
  onResetDemo: () => void;
  onExportCsv: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  pendingCount,
  isDriving,
  onInjectPothole,
  onResetDemo,
  onExportCsv,
}) => {
  return (
    <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-40 backdrop-blur-md bg-opacity-95">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Tagline */}
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-orange-500/20 ring-1 ring-amber-400/30">
              <ShieldCheck className="w-6 h-6 text-slate-950 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xl font-bold tracking-tight bg-gradient-to-r from-white via-slate-100 to-amber-200 bg-clip-text text-transparent">
                  CivicSense
                </span>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                  AP-VIZ V2.4
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden sm:block tracking-wide">
                Smarter Roads. Safer Cities. • <span className="text-slate-300">Vijayawada Municipal Division</span>
              </p>
            </div>
          </div>

          {/* Real-time Status Badges */}
          <div className="hidden lg:flex items-center space-x-3 text-xs">
            <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700/80 text-slate-300">
              <span className={`w-2 h-2 rounded-full ${isDriving ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              <span className="font-mono">EDGE: CS-AP-VIZ-01</span>
            </div>

            <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700/80 text-slate-300">
              <Radio className="w-3.5 h-3.5 text-sky-400 animate-pulse" />
              <span>CLOUD API: 3000/api</span>
            </div>

            <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700/80 text-amber-300/90">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span>DEDUP: 10m / 30s ACTIVE</span>
            </div>
          </div>

          {/* Quick Demo Controls */}
          <div className="flex items-center space-x-2">
            <button
              onClick={onInjectPothole}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 shadow-md shadow-amber-500/20 active:scale-95 transition-all"
              title="Instantly simulates a detected pothole on the road"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Inject Pothole</span>
            </button>

            <button
              onClick={onExportCsv}
              className="hidden sm:inline-flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
              title="Download Work Orders CSV"
            >
              <FileDown className="w-3.5 h-3.5 text-slate-400" />
              <span>CSV</span>
            </button>

            <button
              onClick={onResetDemo}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 border border-transparent hover:border-slate-700 transition-colors"
              title="Reset Demo Data"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex space-x-1 overflow-x-auto py-2 border-t border-slate-800/80 scrollbar-none">
          <button
            onClick={() => setActiveTab('map')}
            className={`inline-flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'map'
                ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Navigation2 className="w-3.5 h-3.5" />
            <span>Live Edge Cam & GIS Map</span>
          </button>

          <button
            onClick={() => setActiveTab('verify')}
            className={`inline-flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'verify'
                ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Human Verification & Triage</span>
            {pendingCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-500 text-slate-950 font-bold ml-1">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('analytics')}
            className={`inline-flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'analytics'
                ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Municipal Road Analytics</span>
          </button>

          <button
            onClick={() => setActiveTab('python')}
            className={`inline-flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'python'
                ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Python Device Simulator Hub</span>
          </button>
        </div>
      </div>
    </header>
  );
};
