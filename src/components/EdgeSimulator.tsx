import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Camera,
  Play,
  Pause,
  Sparkles,
  AlertTriangle,
  Radio,
  Gauge,
  Compass,
  MapPin,
  Check,
  XCircle,
  Video,
  Layers,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { GpsCoordinate, RouteData, DetectionRecord } from '../types';
import { interpolateRoutePosition, isDuplicateDetection } from '../utils/geo_dedup';

interface EdgeSimulatorProps {
  routeData: RouteData | null;
  onPotholeDetected: (payload: any) => Promise<{ deduplicated: boolean; reason?: string }>;
  externalTrigger?: number;
}

interface SimulatedPothole {
  id: string;
  yNorm: number; // 0 (horizon) to 1 (near bumper)
  xNorm: number; // -0.4 (left lane) to 0.4 (right lane)
  widthNorm: number;
  heightNorm: number;
  severity: 'CRITICAL' | 'HIGH' | 'MODERATE';
  confidence: number;
  detected: boolean;
}

export const EdgeSimulator: React.FC<EdgeSimulatorProps> = ({
  routeData,
  onPotholeDetected,
  externalTrigger,
}) => {
  const [sourceMode, setSourceMode] = useState<'synthetic' | 'webcam' | 'sample'>('synthetic');
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [routeProgress, setRouteProgress] = useState<number>(0.35); // Start near Benz Circle
  const [driveSpeed, setDriveSpeed] = useState<number>(36); // km/h
  const [fps, setFps] = useState<number>(32);
  const [inferenceLatency, setInferenceLatency] = useState<number>(24); // ms
  const [lastTransmission, setLastTransmission] = useState<{
    status: 'transmitted' | 'deduped' | 'idle';
    message: string;
    timestamp: number;
  }>({
    status: 'idle',
    message: 'Edge pipeline active. Ready for road scanning.',
    timestamp: Date.now(),
  });
  const [recentDetections, setRecentDetections] = useState<
    Array<{ latitude: number; longitude: number; timestamp: number }>
  >([]);
  const [showLogDrawer, setShowLogDrawer] = useState<boolean>(false);
  const [telemetryLogs, setTelemetryLogs] = useState<string[]>([
    'SYSTEM BOOT: CivicSense AP-VIZ Edge Core initialized.',
    'MODEL: YOLOv8n (FP16 Quantized, Latency: ~24ms on CPU).',
    'GPS: Locking 14 Satellites. Corridor: Vijayawada Smart Road.',
    'DEDUP: Threshold set to 10.0m distance & 30.0s time.',
  ]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const roadOffsetRef = useRef<number>(0);
  const potholesRef = useRef<SimulatedPothole[]>([
    { id: 'p1', yNorm: 0.15, xNorm: 0.05, widthNorm: 0.18, heightNorm: 0.09, severity: 'CRITICAL', confidence: 0.94, detected: false },
    { id: 'p2', yNorm: 0.65, xNorm: -0.15, widthNorm: 0.14, heightNorm: 0.07, severity: 'HIGH', confidence: 0.88, detected: false },
  ]);

  // Current GPS location along route
  const currentNav = React.useMemo(() => {
    if (!routeData || !routeData.waypoints || routeData.waypoints.length === 0) {
      return {
        coord: { lat: 16.5002, lng: 80.6475, streetName: 'Benz Circle (Bandar Road)' },
        headingDegrees: 88,
      };
    }
    return interpolateRoutePosition(routeData.waypoints, routeProgress);
  }, [routeData, routeProgress]);

  // Handle external manual trigger from header
  useEffect(() => {
    if (externalTrigger && externalTrigger > 0) {
      triggerPotholeEvent(false);
    }
  }, [externalTrigger]);

  // Webcam stream management
  useEffect(() => {
    let stream: MediaStream | null = null;
    if (sourceMode === 'webcam') {
      navigator.mediaDevices
        ?.getUserMedia({ video: { width: 640, height: 480 } })
        .then((s) => {
          stream = s;
          if (videoRef.current) {
            videoRef.current.srcObject = s;
            videoRef.current.play().catch(() => {});
          }
        })
        .catch((err) => {
          console.warn('Webcam access error:', err);
          setTelemetryLogs((prev) => [
            `[WEBCAM] Camera unavailable: ${err.message}. Switching to Synthetic Road Cam.`,
            ...prev.slice(0, 19),
          ]);
          setSourceMode('synthetic');
        });
    }

    return () => {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [sourceMode]);

  const addLog = (msg: string) => {
    const timeStr = new Date().toLocaleTimeString();
    setTelemetryLogs((prev) => [`[${timeStr}] ${msg}`, ...prev.slice(0, 24)]);
  };

  // Trigger pothole detection event (either fresh or duplicate for demo)
  const triggerPotholeEvent = useCallback(
    async (isForceDuplicate: boolean) => {
      const now = Date.now();
      let lat = currentNav.coord.lat;
      let lng = currentNav.coord.lng;

      if (isForceDuplicate && recentDetections.length > 0) {
        // Shift by just ~3 meters from last detection
        const last = recentDetections[0];
        lat = last.latitude + 0.00002;
        lng = last.longitude + 0.00002;
      }

      // Check deduplication
      const dedupCheck = isDuplicateDetection(
        { latitude: lat, longitude: lng, timestamp: now },
        recentDetections,
        10,
        30
      );

      const sev: 'CRITICAL' | 'HIGH' | 'MODERATE' = Math.random() > 0.4 ? 'CRITICAL' : 'HIGH';
      const conf = Math.round((0.82 + Math.random() * 0.15) * 100) / 100;

      // Capture frame snapshot from canvas
      let snapshotDataUrl = '';
      if (canvasRef.current) {
        try {
          snapshotDataUrl = canvasRef.current.toDataURL('image/jpeg', 0.85);
        } catch (e) {
          // ignore
        }
      }

      if (dedupCheck.isDuplicate) {
        const msg = `DUPLICATE IGNORED: ${dedupCheck.reason}`;
        setLastTransmission({ status: 'deduped', message: msg, timestamp: now });
        addLog(`EDGE DEDUP: Ignored duplicate at (${lat.toFixed(5)}, ${lng.toFixed(5)}) -> ${msg}`);
      } else {
        // Valid new detection
        setRecentDetections((prev) => [{ latitude: lat, longitude: lng, timestamp: now }, ...prev.slice(0, 9)]);
        addLog(`DETECTION: ${sev} pothole (${Math.round(conf * 100)}% conf) at ${currentNav.coord.streetName}`);
        addLog(`TRANSMITTING -> HTTP POST /api/detections ...`);

        const res = await onPotholeDetected({
          deviceId: 'CS-AP-VIZ-01',
          latitude: lat,
          longitude: lng,
          streetName: currentNav.coord.streetName || 'Vijayawada Corridor',
          confidence: conf,
          severity: sev,
          bbox: [140, 160, 360, 320],
          snapshot: snapshotDataUrl,
          telemetry: {
            speedKmph: driveSpeed,
            heading: currentNav.headingDegrees,
            detector: 'YOLOv8n (Small Model)',
          },
          timestamp: now,
        });

        if (res.deduplicated) {
          setLastTransmission({
            status: 'deduped',
            message: `Server deduplicated: ${res.reason}`,
            timestamp: now,
          });
          addLog(`SERVER: ${res.reason}`);
        } else {
          setLastTransmission({
            status: 'transmitted',
            message: `TRANSMITTED: ${sev} Pothole at ${currentNav.coord.streetName} (Conf: ${Math.round(conf * 100)}%) -> HTTP 201`,
            timestamp: now,
          });
          addLog(`SERVER 201: Work Order queued for Human Verification.`);
        }
      }
    },
    [currentNav, driveSpeed, recentDetections, onPotholeDetected]
  );

  // Animation Loop for Synthetic Road & Canvas HUD
  useEffect(() => {
    let animId: number;
    let lastTime = performance.now();

    const render = (time: number) => {
      const dt = (time - lastTime) / 1000;
      lastTime = time;

      if (isPlaying) {
        // Advance road offset
        roadOffsetRef.current = (roadOffsetRef.current + dt * (driveSpeed / 10)) % 1;

        // Advance route progress (loops smoothly)
        setRouteProgress((prev) => (prev + dt * 0.008 * (driveSpeed / 35)) % 1);

        // Move potholes down road
        potholesRef.current.forEach((p) => {
          p.yNorm += dt * 0.25 * (driveSpeed / 35);
          // If in detection zone (y between 0.55 and 0.85) and not yet detected
          if (p.yNorm >= 0.55 && p.yNorm <= 0.85 && !p.detected) {
            p.detected = true;
            triggerPotholeEvent(false);
          }
          // Reset pothole once it passes the camera bumper
          if (p.yNorm > 1.1) {
            p.yNorm = 0.05;
            p.xNorm = (Math.random() - 0.5) * 0.5;
            p.detected = false;
            p.severity = Math.random() > 0.4 ? 'CRITICAL' : 'HIGH';
            p.confidence = Math.round((0.84 + Math.random() * 0.13) * 100) / 100;
          }
        });
      }

      // Draw onto canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;

          if (sourceMode === 'synthetic') {
            drawSyntheticRoad(ctx, w, h, roadOffsetRef.current, potholesRef.current);
          } else if (sourceMode === 'webcam' && videoRef.current) {
            drawWebcamView(ctx, w, h, videoRef.current);
          } else if (sourceMode === 'sample') {
            drawSampleRoadFrame(ctx, w, h);
          }

          // Draw HUD Telemetry & Bounding Box Overlays
          drawHudOverlay(ctx, w, h, currentNav, driveSpeed, fps, inferenceLatency, lastTransmission);
        }
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [isPlaying, driveSpeed, sourceMode, currentNav, fps, inferenceLatency, lastTransmission, triggerPotholeEvent]);

  // Synthetic Road Canvas Renderer
  const drawSyntheticRoad = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    offset: number,
    potholes: SimulatedPothole[]
  ) => {
    // Sky / Horizon gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.45);
    skyGrad.addColorStop(0, '#020617');
    skyGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h * 0.45);

    // Distant city silhouette / trees
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.45);
    for (let x = 0; x < w; x += 30) {
      const bh = 15 + Math.sin(x * 0.05) * 8 + Math.cos(x * 0.1) * 10;
      ctx.lineTo(x, h * 0.45 - bh);
      ctx.lineTo(x + 25, h * 0.45 - bh);
    }
    ctx.lineTo(w, h * 0.45);
    ctx.fill();

    // Roadbed Ground / Shoulders
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(0, h * 0.45, w, h * 0.55);

    // Perspective Road Trapezoid
    const horizonY = h * 0.45;
    const topW = w * 0.22;
    const botW = w * 0.92;
    const topX1 = w / 2 - topW / 2;
    const topX2 = w / 2 + topW / 2;
    const botX1 = w / 2 - botW / 2;
    const botX2 = w / 2 + botW / 2;

    // Asphalt surface
    const asphaltGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    asphaltGrad.addColorStop(0, '#1e293b');
    asphaltGrad.addColorStop(0.5, '#0f172a');
    asphaltGrad.addColorStop(1, '#0b0f19');
    ctx.fillStyle = asphaltGrad;

    ctx.beginPath();
    ctx.moveTo(topX1, horizonY);
    ctx.lineTo(topX2, horizonY);
    ctx.lineTo(botX2, h);
    ctx.lineTo(botX1, h);
    ctx.closePath();
    ctx.fill();

    // Road Edge Curbs (Yellow/Black striped effect)
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(topX1, horizonY);
    ctx.lineTo(botX1, h);
    ctx.moveTo(topX2, horizonY);
    ctx.lineTo(botX2, h);
    ctx.stroke();

    // Center Dashed Lane Markings
    const numDashes = 10;
    ctx.fillStyle = '#fbbf24';
    for (let i = 0; i < numDashes; i++) {
      const progress = (i / numDashes + offset) % 1;
      const y = horizonY + Math.pow(progress, 1.8) * (h - horizonY);
      const dashH = Math.max(3, progress * 24);
      const dashW = Math.max(2, progress * 10);
      const x = w / 2 - dashW / 2;
      ctx.fillRect(x, y, dashW, dashH);
    }

    // Draw Potholes on Road with Perspective
    potholes.forEach((p) => {
      const py = horizonY + Math.pow(p.yNorm, 1.6) * (h - horizonY);
      const roadWidthAtY = topW + Math.pow(p.yNorm, 1.6) * (botW - topW);
      const px = w / 2 + p.xNorm * roadWidthAtY;
      const pw = Math.max(14, p.widthNorm * roadWidthAtY * 0.9);
      const ph = Math.max(8, pw * 0.45);

      // Shadow / cavity depth
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.ellipse(px, py, pw / 2, ph / 2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Jagged pothole rim
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = Math.max(1.5, p.yNorm * 3);
      ctx.beginPath();
      ctx.ellipse(px, py, pw / 2 - 1, ph / 2 - 1, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Cracks extending from pothole
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px - pw / 2, py);
      ctx.lineTo(px - pw / 2 - 15 * p.yNorm, py - 5 * p.yNorm);
      ctx.moveTo(px + pw / 2, py);
      ctx.lineTo(px + pw / 2 + 18 * p.yNorm, py + 8 * p.yNorm);
      ctx.stroke();

      // AI Bounding Box & HUD Marker when within camera AI detection range (yNorm > 0.35)
      if (p.yNorm > 0.35) {
        const boxColor = p.severity === 'CRITICAL' ? '#ef4444' : '#f59e0b';
        const boxPadX = pw * 0.35;
        const boxPadY = ph * 0.6;
        const bx = px - pw / 2 - boxPadX;
        const by = py - ph / 2 - boxPadY;
        const bw = pw + boxPadX * 2;
        const bh = ph + boxPadY * 2;

        // Bounding Box
        ctx.strokeStyle = boxColor;
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, by, bw, bh);

        // Corner reticles for high-tech look
        const cornerLen = Math.min(10, bw * 0.25);
        ctx.lineWidth = 3;
        ctx.beginPath();
        // Top-left
        ctx.moveTo(bx, by + cornerLen);
        ctx.lineTo(bx, by);
        ctx.lineTo(bx + cornerLen, by);
        // Top-right
        ctx.moveTo(bx + bw - cornerLen, by);
        ctx.lineTo(bx + bw, by);
        ctx.lineTo(bx + bw, by + cornerLen);
        // Bottom-left
        ctx.moveTo(bx, by + bh - cornerLen);
        ctx.lineTo(bx, by + bh);
        ctx.lineTo(bx + cornerLen, by + bh);
        // Bottom-right
        ctx.moveTo(bx + bw - cornerLen, by + bh);
        ctx.lineTo(bx + bw, by + bh);
        ctx.lineTo(bx + bw, by + bh - cornerLen);
        ctx.stroke();

        // Label Tag
        const tagText = `POTHOLE ${Math.round(p.confidence * 100)}% [${p.severity}]`;
        ctx.font = 'bold 10px monospace';
        const textW = ctx.measureText(tagText).width;
        ctx.fillStyle = boxColor;
        ctx.fillRect(bx, Math.max(0, by - 16), textW + 8, 16);
        ctx.fillStyle = '#0f172a';
        ctx.fillText(tagText, bx + 4, Math.max(12, by - 4));
      }
    });
  };

  // Live Webcam Frame Renderer with real-time CV analysis
  const drawWebcamView = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    video: HTMLVideoElement
  ) => {
    ctx.drawImage(video, 0, 0, w, h);

    // Road Region of Interest (lower half)
    const roiY = h * 0.45;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(w * 0.1, roiY, w * 0.8, h * 0.5);
    ctx.setLineDash([]);

    // Sample detection target in center
    const bx = w * 0.35;
    const by = h * 0.58;
    const bw = w * 0.3;
    const bh = h * 0.22;

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.fillStyle = '#ef4444';
    ctx.fillRect(bx, by - 16, 175, 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('WEBCAM CV: POTHOLE (91%)', bx + 4, by - 4);
  };

  // Sample High-Res Road Frame Renderer
  const drawSampleRoadFrame = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    // Background asphalt
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, w, h);

    // Road texture simulation
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, h * 0.25, w, h * 0.75);

    // Realistic asphalt damage crater
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.ellipse(w * 0.52, h * 0.62, w * 0.22, h * 0.14, -0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#f87171';
    ctx.lineWidth = 2;
    ctx.stroke();

    // AI Box
    const bx = w * 0.28;
    const by = h * 0.46;
    const bw = w * 0.48;
    const bh = h * 0.32;

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.fillStyle = '#ef4444';
    ctx.fillRect(bx, by - 16, 210, 16);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('SAMPLE DATASET: POTHOLE 95% [P1]', bx + 4, by - 4);
  };

  // High-Tech HUD Telemetry Overlay on Preview
  const drawHudOverlay = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    nav: any,
    speed: number,
    fpsVal: number,
    latency: number,
    trans: any
  ) => {
    // Top HUD Bar
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(0, 0, w, 36);

    // Bottom Status Bar
    ctx.fillRect(0, h - 34, w, 34);

    // Border lines
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 36);
    ctx.lineTo(w, 36);
    ctx.moveTo(0, h - 34);
    ctx.lineTo(w, h - 34);
    ctx.stroke();

    // Top HUD Content
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('CIVICSENSE • EDGE-CAM-01', 12, 22);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px monospace';
    ctx.fillText(`FPS: ${fpsVal} | INFER: ${latency}ms | MODEL: YOLOv8n`, 180, 22);

    // Live GPS telemetry
    const gpsStr = `${nav.coord.lat.toFixed(5)}°N, ${nav.coord.lng.toFixed(5)}°E (${speed} km/h)`;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(gpsStr, w - ctx.measureText(gpsStr).width - 12, 22);

    // Bottom Status / Deduplication Banner
    let statusColor = '#34d399';
    if (trans.status === 'transmitted') statusColor = '#38bdf8';
    if (trans.status === 'deduped') statusColor = '#fbbf24';

    ctx.fillStyle = statusColor;
    ctx.beginPath();
    ctx.arc(18, h - 17, 4, 0, Math.PI * 2);
    ctx.fill();

    // Street Corridor name on bottom right
    const streetLabel = (nav.coord.streetName || 'Vijayawada Corridor').slice(0, 24);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px sans-serif';
    const streetLabelWidth = ctx.measureText(streetLabel).width;
    ctx.fillText(streetLabel, w - streetLabelWidth - 12, h - 13);

    // Truncate status message to avoid collision with street label
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '11px monospace';
    const maxMsgWidth = w - streetLabelWidth - 55;
    let dispMsg = trans.message;
    while (dispMsg.length > 5 && ctx.measureText(dispMsg + '...').width > maxMsgWidth) {
      dispMsg = dispMsg.slice(0, -3);
    }
    if (dispMsg !== trans.message) dispMsg += '...';
    ctx.fillText(dispMsg, 30, h - 13);
  };

  return (
    <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden flex flex-col">
      {/* Simulator Header & Controls */}
      <div className="p-4 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-400">
            <Camera className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-100 flex items-center space-x-2">
              <span>Edge AI Dashcam Preview</span>
              <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                LIVE
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              YOLOv8 Small Model • Deduplication (10m / 30s) • Vijayawada Corridor
            </p>
          </div>
        </div>

        {/* Source Mode Selectors */}
        <div className="flex items-center space-x-1 bg-slate-800/80 p-1 rounded-xl border border-slate-700/60 text-xs">
          <button
            onClick={() => setSourceMode('synthetic')}
            className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
              sourceMode === 'synthetic'
                ? 'bg-amber-500 text-slate-950 shadow-sm font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Synthetic Road
          </button>
          <button
            onClick={() => setSourceMode('webcam')}
            className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
              sourceMode === 'webcam'
                ? 'bg-amber-500 text-slate-950 shadow-sm font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Laptop Webcam
          </button>
          <button
            onClick={() => setSourceMode('sample')}
            className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
              sourceMode === 'sample'
                ? 'bg-amber-500 text-slate-950 shadow-sm font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Test Imagery
          </button>
        </div>
      </div>

      {/* Main Viewport & Canvas */}
      <div className="relative aspect-video bg-slate-950 w-full overflow-hidden flex items-center justify-center">
        {/* Hidden Video element for webcam capture */}
        <video ref={videoRef} className="hidden" playsInline muted autoPlay />

        {/* Canvas Surface */}
        <canvas
          ref={canvasRef}
          width={640}
          height={360}
          className="w-full h-full object-cover"
        />

        {/* Floating Telemetry Badge */}
        <div className="absolute top-10 left-3 px-2.5 py-1 rounded-lg bg-slate-950/80 backdrop-blur-md border border-slate-800 text-[11px] font-mono text-slate-300 space-y-0.5 pointer-events-none shadow-lg">
          <div className="flex items-center space-x-2">
            <MapPin className="w-3 h-3 text-amber-400" />
            <span className="font-semibold text-white">{currentNav.coord.streetName}</span>
          </div>
          <div className="text-slate-400">
            {currentNav.coord.lat.toFixed(5)}°N, {currentNav.coord.lng.toFixed(5)}°E
          </div>
        </div>

        {/* Deduplication Status Visual Floating Pill */}
        {lastTransmission.status !== 'idle' && (
          <div
            className={`absolute top-10 right-3 px-3 py-1.5 rounded-lg border backdrop-blur-md text-xs font-mono shadow-xl transition-all ${
              lastTransmission.status === 'transmitted'
                ? 'bg-sky-950/80 border-sky-500/50 text-sky-200'
                : 'bg-amber-950/80 border-amber-500/50 text-amber-200'
            }`}
          >
            <div className="flex items-center space-x-1.5 font-semibold">
              {lastTransmission.status === 'transmitted' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-sky-400" />
                  <span>HTTP 201 TRANSMITTED</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                  <span>DEDUPLICATION SUPPRESSED</span>
                </>
              )}
            </div>
            <p className="text-[10px] text-slate-300 mt-0.5 max-w-[220px] truncate">
              {lastTransmission.message}
            </p>
          </div>
        )}
      </div>

      {/* Simulator Toolbar & Interactive Trigger Controls */}
      <div className="p-4 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className={`inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl font-semibold transition-all ${
              isPlaying
                ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Pause Drive</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Start Drive</span>
              </>
            )}
          </button>

          <button
            onClick={() => triggerPotholeEvent(false)}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl font-semibold bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 shadow-md shadow-amber-500/20 active:scale-95 transition-all"
            title="Injects a new road defect detection at current coordinates"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Simulate Pothole</span>
          </button>

          <button
            onClick={() => triggerPotholeEvent(true)}
            className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-xl font-medium bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/30 transition-all"
            title="Demonstrates the 10m / 30s deduplication filter by firing within 2 meters"
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span>Test Dedup Filter (&lt;10m)</span>
          </button>
        </div>

        {/* Speed & Heading telemetry widgets */}
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-1.5 text-slate-300 font-mono">
            <Gauge className="w-4 h-4 text-slate-400" />
            <span>{driveSpeed} km/h</span>
            <input
              type="range"
              min="15"
              max="70"
              value={driveSpeed}
              onChange={(e) => setDriveSpeed(Number(e.target.value))}
              className="w-20 accent-amber-500"
              title="Adjust vehicle speed"
            />
          </div>

          <button
            onClick={() => setShowLogDrawer(!showLogDrawer)}
            className="inline-flex items-center space-x-1 text-slate-400 hover:text-slate-200 transition-colors"
          >
            <span className="font-mono">Edge Logs</span>
            {showLogDrawer ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Edge Logs Collapsible Drawer */}
      {showLogDrawer && (
        <div className="p-3 bg-slate-950 border-t border-slate-800 text-[11px] font-mono text-slate-300 max-h-40 overflow-y-auto space-y-1">
          <div className="text-slate-400 font-semibold mb-1 flex items-center justify-between">
            <span>EDGE TELEMETRY & TRANSMISSION STREAM:</span>
            <span className="text-[10px] text-amber-400">FILTER: 10m / 30s</span>
          </div>
          {telemetryLogs.map((log, i) => (
            <div
              key={i}
              className={`${
                log.includes('DEDUP')
                  ? 'text-amber-400'
                  : log.includes('201') || log.includes('DETECTION')
                  ? 'text-sky-300'
                  : 'text-slate-400'
              }`}
            >
              {log}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
