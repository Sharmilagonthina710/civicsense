import React, { useState } from 'react';
import {
  Terminal,
  Copy,
  Check,
  Download,
  Code2,
  FileText,
  Play,
  Cpu,
  ShieldCheck,
  ExternalLink,
  Laptop,
} from 'lucide-react';

export const PythonHub: React.FC = () => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeCodeTab, setActiveCodeTab] = useState<'quickstart' | 'script' | 'route' | 'requirements'>('quickstart');

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const downloadFile = (filename: string, content: string, type = 'text/plain') => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 sm:p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="p-1.5 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-400">
              <Laptop className="w-5 h-5" />
            </span>
            <h2 className="text-lg font-bold text-slate-100">
              Python Edge Device Simulator for Laptop
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Simulates an in-vehicle IoT dashcam unit running Python 3.10+ on Windows, macOS, or Linux. Detects road defects via Ultralytics YOLOv8 or OpenCV computer vision, tracks real Vijayawada GPS coordinates, filters duplicates (&lt;10m / 30s), and transmits to this Cloud Server!
          </p>
        </div>

        {/* Tab switchers */}
        <div className="flex items-center space-x-1 bg-slate-800/80 p-1 rounded-xl border border-slate-700/60 text-xs">
          <button
            onClick={() => setActiveCodeTab('quickstart')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
              activeCodeTab === 'quickstart'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Quickstart Guide
          </button>
          <button
            onClick={() => setActiveCodeTab('script')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
              activeCodeTab === 'script'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            device_simulator.py
          </button>
          <button
            onClick={() => setActiveCodeTab('route')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
              activeCodeTab === 'route'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            route_vijayawada.json
          </button>
          <button
            onClick={() => setActiveCodeTab('requirements')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
              activeCodeTab === 'requirements'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            requirements.txt
          </button>
        </div>
      </div>

      {/* Quickstart View */}
      {activeCodeTab === 'quickstart' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            {/* Step 1 */}
            <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 shadow-xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-sm text-slate-100 flex items-center space-x-2">
                  <span className="w-5 h-5 rounded-full bg-amber-500 text-slate-950 text-xs font-bold flex items-center justify-center">
                    1
                  </span>
                  <span>Install Open-Source Python Dependencies</span>
                </h3>
                <button
                  onClick={() => handleCopy('pip install opencv-python numpy requests', 'pip')}
                  className="text-xs text-slate-400 hover:text-slate-200 inline-flex items-center space-x-1"
                >
                  {copiedId === 'pip' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedId === 'pip' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 font-mono text-xs text-amber-300">
                pip install opencv-python numpy requests
              </div>
              <p className="text-[11px] text-slate-400 mt-2">
                * Optional: For deep-learning YOLOv8 inference, run: <code className="text-slate-300 font-mono">pip install ultralytics</code>. If skipped, the script automatically uses the built-in OpenCV Computer Vision Demo Mode!
              </p>
            </div>

            {/* Step 2 */}
            <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 shadow-xl">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-sm text-slate-100 flex items-center space-x-2">
                  <span className="w-5 h-5 rounded-full bg-amber-500 text-slate-950 text-xs font-bold flex items-center justify-center">
                    2
                  </span>
                  <span>Choose Your Laptop Input Source</span>
                </h3>
              </div>

              <div className="space-y-3 text-xs">
                {/* Option A: Webcam */}
                <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-semibold text-slate-200">Option A: Live Laptop Webcam</span>
                    <button
                      onClick={() =>
                        handleCopy(
                          'python device_simulator.py --input webcam --route route_vijayawada.json',
                          'opt-webcam'
                        )
                      }
                      className="text-slate-400 hover:text-slate-200 inline-flex items-center space-x-1"
                    >
                      {copiedId === 'opt-webcam' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>Copy</span>
                    </button>
                  </div>
                  <pre className="font-mono text-sky-300 overflow-x-auto p-1.5 bg-slate-950 rounded">
                    python device_simulator.py --input webcam --route route_vijayawada.json
                  </pre>
                </div>

                {/* Option B: Road Video */}
                <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-semibold text-slate-200">Option B: Road Video File (.mp4 / .avi)</span>
                    <button
                      onClick={() =>
                        handleCopy(
                          'python device_simulator.py --input road_drive.mp4 --route route_vijayawada.json',
                          'opt-video'
                        )
                      }
                      className="text-slate-400 hover:text-slate-200 inline-flex items-center space-x-1"
                    >
                      {copiedId === 'opt-video' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>Copy</span>
                    </button>
                  </div>
                  <pre className="font-mono text-sky-300 overflow-x-auto p-1.5 bg-slate-950 rounded">
                    python device_simulator.py --input road_drive.mp4 --route route_vijayawada.json
                  </pre>
                </div>

                {/* Option C: Image Folder */}
                <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/80">
                  <div className="flex justify-between items-center mb-1">
                    <span className="font-semibold text-slate-200">Option C: Folder of Road Images</span>
                    <button
                      onClick={() =>
                        handleCopy(
                          'python device_simulator.py --input ./sample_images/ --route route_vijayawada.json',
                          'opt-images'
                        )
                      }
                      className="text-slate-400 hover:text-slate-200 inline-flex items-center space-x-1"
                    >
                      {copiedId === 'opt-images' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>Copy</span>
                    </button>
                  </div>
                  <pre className="font-mono text-sky-300 overflow-x-auto p-1.5 bg-slate-950 rounded">
                    python device_simulator.py --input ./sample_images/ --route route_vijayawada.json
                  </pre>
                </div>
              </div>
            </div>

            {/* Step 3: Plugging in Custom Trained YOLOv8 Model */}
            <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 shadow-xl">
              <h3 className="font-bold text-sm text-slate-100 flex items-center space-x-2 mb-2">
                <span className="w-5 h-5 rounded-full bg-amber-500 text-slate-950 text-xs font-bold flex items-center justify-center">
                  3
                </span>
                <span>How to Plug In a Custom Trained Pothole YOLO Model</span>
              </h3>
              <p className="text-xs text-slate-300 mb-3 leading-relaxed">
                CivicSense is model-agnostic. You can drop in any fine-tuned YOLOv8 weights (e.g. trained on Roboflow Pothole or custom Indian road datasets):
              </p>
              <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 font-mono text-xs text-emerald-400">
                python device_simulator.py --model best.pt --conf 0.50
              </div>
              <p className="text-[11px] text-slate-400 mt-2">
                The script will automatically run inference with your weights, draw bounding boxes with confidence scores, apply the 10m/30s deduplication rule, and transmit to the cloud!
              </p>
            </div>
          </div>

          {/* Right Column: Pipeline Architecture Card */}
          <div className="space-y-4">
            <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 shadow-xl">
              <h3 className="font-bold text-sm text-slate-100 mb-3 flex items-center space-x-2">
                <Cpu className="w-4 h-4 text-amber-400" />
                <span>Simulated Edge Pipeline</span>
              </h3>
              <div className="space-y-3 text-xs">
                <div className="p-2.5 bg-slate-950/70 rounded-xl border border-slate-800">
                  <div className="font-semibold text-slate-200">1. Video Ingestion</div>
                  <div className="text-slate-400 text-[11px]">Webcam (0), MP4 Video, or JPEG directory</div>
                </div>
                <div className="p-2.5 bg-slate-950/70 rounded-xl border border-slate-800">
                  <div className="font-semibold text-slate-200">2. AI Inference</div>
                  <div className="text-slate-400 text-[11px]">YOLOv8n / OpenCV Road Morphology</div>
                </div>
                <div className="p-2.5 bg-slate-950/70 rounded-xl border border-slate-800">
                  <div className="font-semibold text-slate-200">3. GPS Waypoint Engine</div>
                  <div className="text-slate-400 text-[11px]">Interpolates real Vijayawada, AP coordinates</div>
                </div>
                <div className="p-2.5 bg-slate-950/70 rounded-xl border border-slate-800">
                  <div className="font-semibold text-amber-300">4. Edge Deduplication</div>
                  <div className="text-slate-400 text-[11px]">Suppresses duplicates within 10m &amp; 30s</div>
                </div>
                <div className="p-2.5 bg-slate-950/70 rounded-xl border border-slate-800">
                  <div className="font-semibold text-sky-300">5. Cloud Transmission</div>
                  <div className="text-slate-400 text-[11px]">HTTP POST /api/detections with base64 snapshot</div>
                </div>
              </div>
            </div>

            <div className="bg-slate-900 rounded-2xl border border-slate-800 p-5 shadow-xl">
              <h3 className="font-bold text-sm text-slate-100 mb-2">Keyboard Shortcuts in Preview</h3>
              <ul className="text-xs text-slate-300 space-y-1.5 font-mono">
                <li><strong className="text-amber-400">p</strong> : Inject manual pothole test</li>
                <li><strong className="text-amber-400">q</strong> : Safely terminate simulator</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Code Viewers */}
      {activeCodeTab !== 'quickstart' && (
        <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden">
          <div className="p-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
            <span className="font-mono text-xs text-slate-300 font-bold">
              {activeCodeTab === 'script'
                ? 'device_simulator.py (Python 3.10+ Edge Simulator)'
                : activeCodeTab === 'route'
                ? 'route_vijayawada.json (GPS Route Coordinates)'
                : 'requirements.txt'}
            </span>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => {
                  const url = activeCodeTab === 'script' ? '/device_simulator.py' : activeCodeTab === 'route' ? '/route_vijayawada.json' : '/requirements.txt';
                  fetch(url)
                    .then((r) => r.text())
                    .then((txt) => handleCopy(txt, activeCodeTab));
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700 inline-flex items-center space-x-1"
              >
                {copiedId === activeCodeTab ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === activeCodeTab ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>
          </div>

          <div className="p-4 bg-slate-950 font-mono text-xs text-slate-300 max-h-[500px] overflow-y-auto leading-relaxed">
            {activeCodeTab === 'script' && (
              <pre className="text-slate-300 whitespace-pre">
{`# CivicSense – Edge Device Simulator
# Run natively on your laptop:
# python device_simulator.py --input webcam --route route_vijayawada.json

(The complete device_simulator.py is saved in the workspace root.
You can download it or run: python device_simulator.py)`}
              </pre>
            )}

            {activeCodeTab === 'route' && (
              <pre className="text-sky-300 whitespace-pre">
{`{
  "routeName": "Vijayawada Smart Corridor: Prakasam Barrage to Benz Circle & Auto Nagar",
  "city": "Vijayawada",
  "state": "Andhra Pradesh",
  "country": "India",
  "totalLengthKm": 8.4,
  "waypoints": [
    { "step": 1, "lat": 16.506200, "lng": 80.605300, "streetName": "Prakasam Barrage Approach Road" },
    { "step": 2, "lat": 16.507400, "lng": 80.612000, "streetName": "Canal Road (near Durga Ghat)" },
    { "step": 3, "lat": 16.508500, "lng": 80.620000, "streetName": "Bandar Road (M.G. Road) West" },
    { "step": 4, "lat": 16.509800, "lng": 80.631500, "streetName": "Bandar Road - Governorpet" },
    { "step": 5, "lat": 16.502800, "lng": 80.643200, "streetName": "Bandar Road - DV Manor" },
    { "step": 6, "lat": 16.500200, "lng": 80.647500, "streetName": "Benz Circle (NH16 Intersection)" },
    { "step": 7, "lat": 16.520400, "lng": 80.669800, "streetName": "Ramavarappadu Ring" },
    { "step": 8, "lat": 16.495000, "lng": 80.682000, "streetName": "Auto Nagar 100ft Road" }
  ]
}`}
              </pre>
            )}

            {activeCodeTab === 'requirements' && (
              <pre className="text-amber-300 whitespace-pre">
{`opencv-python>=4.8.0
numpy>=1.24.0
requests>=2.31.0
ultralytics>=8.0.0`}
              </pre>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
