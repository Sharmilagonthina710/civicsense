import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  MapPin,
  Layers,
  Crosshair,
  Filter,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Navigation,
} from 'lucide-react';
import { DetectionRecord, RouteData } from '../types';

interface GisMapProps {
  detections: DetectionRecord[];
  routeData: RouteData | null;
  currentCoord: { lat: number; lng: number; streetName?: string; heading?: number };
  onSelectDetection: (detection: DetectionRecord) => void;
}

export const GisMap: React.FC<GisMapProps> = ({
  detections,
  routeData,
  currentCoord,
  onSelectDetection,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const vehicleMarkerRef = useRef<L.Marker | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);

  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterSeverity, setFilterSeverity] = useState<string>('all');

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Center on Benz Circle, Vijayawada, Andhra Pradesh
    const map = L.map(mapContainerRef.current, {
      center: [16.5002, 80.6475],
      zoom: 14,
      zoomControl: true,
      attributionControl: false,
    });

    // Clean OpenStreetMap tiles without API key or watermark
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Draw Route Polyline when routeData is loaded
  useEffect(() => {
    if (!mapRef.current || !routeData || !routeData.waypoints) return;

    if (polylineRef.current) {
      polylineRef.current.remove();
    }

    const latlngs: [number, number][] = routeData.waypoints.map((w) => [w.lat, w.lng]);
    const polyline = L.polyline(latlngs, {
      color: '#38bdf8',
      weight: 5,
      opacity: 0.8,
      dashArray: '8, 8',
    }).addTo(mapRef.current);

    polylineRef.current = polyline;
  }, [routeData]);

  // Update Vehicle Live Marker
  useEffect(() => {
    if (!mapRef.current) return;

    const vehicleIcon = L.divIcon({
      className: 'custom-vehicle-marker',
      html: `
        <div style="position: relative; width: 36px; height: 36px; display: flex; items-center; justify-content: center;">
          <div style="position: absolute; inset: 0; border-radius: 9999px; background: rgba(56, 189, 248, 0.4); animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
          <div style="position: relative; width: 28px; height: 28px; border-radius: 9999px; background: #0284c7; border: 2px solid #ffffff; box-shadow: 0 4px 6px rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; transform: rotate(${currentCoord.heading || 0}deg);">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="12 2 19 21 12 17 5 21 12 2"></polygon>
            </svg>
          </div>
        </div>
      `,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
    });

    if (!vehicleMarkerRef.current) {
      vehicleMarkerRef.current = L.marker([currentCoord.lat, currentCoord.lng], {
        icon: vehicleIcon,
        zIndexOffset: 1000,
      }).addTo(mapRef.current);
    } else {
      vehicleMarkerRef.current.setLatLng([currentCoord.lat, currentCoord.lng]);
      vehicleMarkerRef.current.setIcon(vehicleIcon);
    }
  }, [currentCoord]);

  // Update Pothole Markers
  useEffect(() => {
    if (!mapRef.current || !markersLayerRef.current) return;

    markersLayerRef.current.clearLayers();

    const filtered = detections.filter((d) => {
      if (filterStatus !== 'all' && d.status !== filterStatus) return false;
      if (filterSeverity !== 'all' && d.severity !== filterSeverity) return false;
      return true;
    });

    filtered.forEach((d) => {
      let pinColor = '#ef4444'; // Red for critical
      let strokeColor = '#b91c1c';
      if (d.status === 'repaired') {
        pinColor = '#10b981'; // Green
        strokeColor = '#047857';
      } else if (d.status === 'verified') {
        pinColor = '#3b82f6'; // Blue
        strokeColor = '#1d4ed8';
      } else if (d.status === 'rejected') {
        pinColor = '#64748b'; // Slate
        strokeColor = '#475569';
      } else if (d.severity === 'HIGH') {
        pinColor = '#f97316'; // Orange
        strokeColor = '#c2410c';
      } else if (d.severity === 'MODERATE') {
        pinColor = '#eab308'; // Yellow
        strokeColor = '#a16207';
      }

      const potholeIcon = L.divIcon({
        className: 'custom-pothole-marker',
        html: `
          <div style="cursor: pointer; transform: translate(-50%, -100%);">
            <div style="background: ${pinColor}; border: 2px solid #ffffff; width: 24px; height: 24px; border-radius: 9999px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 6px rgba(0,0,0,0.3); font-size: 10px; font-weight: bold; color: #ffffff;">
              !
            </div>
            <div style="width: 2px; height: 8px; background: ${strokeColor}; margin: 0 auto;"></div>
          </div>
        `,
        iconSize: [24, 32],
        iconAnchor: [12, 32],
      });

      const marker = L.marker([d.latitude, d.longitude], { icon: potholeIcon });

      // Build Interactive Popup
      const popupContent = document.createElement('div');
      popupContent.className = 'p-1 text-slate-100 max-w-[260px] font-sans';
      popupContent.innerHTML = `
        <div style="font-weight: 700; font-size: 13px; margin-bottom: 4px; display: flex; justify-content: space-between; align-items: center;">
          <span>${d.id}</span>
          <span style="font-size: 10px; padding: 2px 6px; border-radius: 4px; background: ${pinColor}22; color: ${pinColor}; border: 1px solid ${pinColor}55;">
            ${d.severity}
          </span>
        </div>
        <div style="font-size: 11px; color: #94a3b8; margin-bottom: 6px;">
          ${d.streetName}
        </div>
        ${
          d.snapshot
            ? `<img src="${d.snapshot}" style="width: 100%; height: 90px; object-fit: cover; border-radius: 6px; margin-bottom: 6px; border: 1px solid #334155; background: #0f172a;"/>`
            : ''
        }
        <div style="font-size: 10px; font-family: monospace; color: #cbd5e1; margin-bottom: 8px;">
          GPS: ${d.latitude.toFixed(5)}N, ${d.longitude.toFixed(5)}E<br/>
          Confidence: ${Math.round(d.confidence * 100)}% • Status: ${d.status.toUpperCase()}
        </div>
        <button id="btn-triage-${d.id}" style="width: 100%; padding: 6px; background: #f59e0b; color: #0f172a; font-weight: 600; font-size: 11px; border-radius: 6px; border: none; cursor: pointer;">
          Inspect & Triage
        </button>
      `;

      marker.bindPopup(popupContent);

      marker.on('popupopen', () => {
        const btn = document.getElementById(`btn-triage-${d.id}`);
        if (btn) {
          btn.onclick = () => {
            onSelectDetection(d);
          };
        }
      });

      markersLayerRef.current?.addLayer(marker);
    });
  }, [detections, filterStatus, filterSeverity, onSelectDetection]);

  const handleRecenterVehicle = () => {
    if (mapRef.current) {
      mapRef.current.setView([currentCoord.lat, currentCoord.lng], 16, { animate: true });
    }
  };

  const handleResetCorridorView = () => {
    if (mapRef.current) {
      mapRef.current.setView([16.5002, 80.6475], 14, { animate: true });
    }
  };

  return (
    <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden flex flex-col h-full min-h-[460px]">
      {/* Map Control Bar */}
      <div className="p-3 bg-slate-900/90 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 bg-sky-500/10 border border-sky-500/20 rounded-lg text-sky-400">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <span className="font-semibold text-slate-100">Vijayawada GIS Road Network</span>
            <span className="text-slate-400 text-[11px] block">
              AP Corridor: Prakasam Barrage ➔ Benz Circle ➔ Auto Nagar
            </span>
          </div>
        </div>

        {/* Filters */}
        <div className="flex items-center space-x-2">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-slate-800 text-slate-200 border border-slate-700 rounded-lg px-2 py-1 text-xs focus:ring-1 focus:ring-amber-500"
          >
            <option value="all">All Statuses ({detections.length})</option>
            <option value="pending_verification">Pending Review</option>
            <option value="verified">Verified & Queued</option>
            <option value="repaired">Repaired</option>
            <option value="rejected">Rejected</option>
          </select>

          <button
            onClick={handleRecenterVehicle}
            className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
            title="Focus on live moving edge vehicle"
          >
            <Navigation className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">Follow Vehicle</span>
          </button>

          <button
            onClick={handleResetCorridorView}
            className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
            title="Reset overview to Vijayawada city"
          >
            <Crosshair className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">City View</span>
          </button>
        </div>
      </div>

      {/* Leaflet Map Div */}
      <div className="relative flex-1 w-full min-h-[380px]">
        <div ref={mapContainerRef} className="w-full h-full" style={{ zIndex: 10 }} />

        {/* Legend Overlay */}
        <div className="absolute bottom-3 left-3 z-[20] bg-slate-900/90 backdrop-blur-md p-2.5 rounded-xl border border-slate-800 text-[11px] space-y-1 shadow-lg pointer-events-none">
          <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
            Severity Legend
          </div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-red-400/30" />
            <span className="text-slate-300">Critical Crater (&gt;80% / Deep)</span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
            <span className="text-slate-300">High Severity</span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
            <span className="text-slate-300">Verified Work Order</span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-slate-300">Repaired / Cold Patched</span>
          </div>
        </div>
      </div>
    </div>
  );
};
