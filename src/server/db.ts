import { calculateHaversineDistance, calculateRoadConditionIndex } from '../utils/geo_dedup.js';

export interface DetectionRecord {
  id: string;
  deviceId: string;
  timestamp: number;
  latitude: number;
  longitude: number;
  streetName: string;
  confidence: number;
  severity: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';
  bbox: [number, number, number, number]; // [x1, y1, x2, y2]
  snapshot: string; // base64 or image URL
  telemetry: {
    speedKmph: number;
    heading: number;
    detector?: string;
  };
  status: 'pending_verification' | 'verified' | 'rejected' | 'repaired';
  priority: 'P1-CRITICAL' | 'P2-HIGH' | 'P3-MODERATE' | 'P4-LOW';
  assignedAuthority: string;
  notes?: string;
  verifiedAt?: number;
  reviewerName?: string;
  dedupCount?: number;
}

// Generate realistic road damage SVG thumbnails for seeds
function createPotholeThumbnailSvg(type: 'crater' | 'crack' | 'deep_pothole' | 'cluster', street: string): string {
  let shapePath = '';
  let color = '#ef4444';
  if (type === 'deep_pothole') {
    shapePath = '<ellipse cx="160" cy="110" rx="90" ry="45" fill="#090d16" stroke="#ef4444" stroke-width="4"/>' +
      '<ellipse cx="155" cy="108" rx="65" ry="30" fill="#020617"/>' +
      '<path d="M 90 100 Q 140 140 230 110" stroke="#f87171" stroke-width="2" fill="none"/>';
    color = '#ef4444';
  } else if (type === 'crater') {
    shapePath = '<path d="M 80 80 Q 130 50 200 70 Q 250 110 230 140 Q 180 170 120 150 Q 70 130 80 80 Z" fill="#090d16" stroke="#f97316" stroke-width="4"/>' +
      '<circle cx="160" cy="110" r="30" fill="#020617"/>';
    color = '#f97316';
  } else if (type === 'cluster') {
    shapePath = '<ellipse cx="110" cy="100" rx="40" ry="25" fill="#090d16" stroke="#eab308" stroke-width="3"/>' +
      '<ellipse cx="190" cy="120" rx="50" ry="30" fill="#090d16" stroke="#eab308" stroke-width="3"/>' +
      '<ellipse cx="160" cy="80" rx="30" ry="18" fill="#090d16" stroke="#eab308" stroke-width="2"/>';
    color = '#eab308';
  } else {
    shapePath = '<path d="M 70 130 L 120 110 L 160 120 L 210 90 L 250 95" stroke="#38bdf8" stroke-width="6" fill="none" stroke-linecap="round"/>' +
      '<path d="M 120 110 L 130 75" stroke="#38bdf8" stroke-width="4" fill="none"/>';
    color = '#38bdf8';
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">
    <rect width="320" height="200" fill="#1e293b"/>
    <!-- Asphalt road texture -->
    <rect x="0" y="30" width="320" height="170" fill="#334155"/>
    <line x1="0" y1="30" x2="320" y2="30" stroke="#64748b" stroke-width="2"/>
    <!-- Lane markings -->
    <line x1="160" y1="35" x2="160" y2="65" stroke="#fef08a" stroke-width="4" stroke-dasharray="16 12"/>
    <line x1="160" y1="85" x2="160" y2="125" stroke="#fef08a" stroke-width="4" stroke-dasharray="16 12"/>
    <line x1="160" y1="145" x2="160" y2="195" stroke="#fef08a" stroke-width="4" stroke-dasharray="16 12"/>
    <!-- Pothole geometry -->
    ${shapePath}
    <!-- AI Bounding Box Overlay -->
    <rect x="60" y="55" width="200" height="110" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="4 2"/>
    <rect x="60" y="38" width="135" height="18" fill="${color}"/>
    <text x="65" y="51" font-family="monospace" font-size="11" font-weight="bold" fill="#ffffff">POTHOLE [AI: ${type.toUpperCase()}]</text>
    <!-- Telemetry stamp -->
    <rect x="0" y="176" width="320" height="24" fill="rgba(15, 23, 42, 0.85)"/>
    <text x="10" y="192" font-family="monospace" font-size="10" fill="#94a3b8">CAM-01 • ${street.slice(0, 32)}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// Initial realistic seed detections located along actual Vijayawada corridors
function createInitialSeedData(): DetectionRecord[] {
  const now = Date.now();
  return [
    {
      id: 'CS-VIZ-001',
      deviceId: 'CS-AP-VIZ-01',
      timestamp: now - 18 * 60 * 1000,
      latitude: 16.500210,
      longitude: 80.647520,
      streetName: 'Benz Circle (Near Underpass Ramp)',
      confidence: 0.94,
      severity: 'CRITICAL',
      bbox: [80, 70, 240, 160],
      snapshot: createPotholeThumbnailSvg('deep_pothole', 'Benz Circle Underpass'),
      telemetry: { speedKmph: 24, heading: 88, detector: 'YOLOv8n-Pothole' },
      status: 'pending_verification',
      priority: 'P1-CRITICAL',
      assignedAuthority: 'Vijayawada Municipal Corporation (VMC) - Circle 2',
      notes: 'Deep road cavity in slow lane. Risk of two-wheeler skidding during peak traffic.',
    },
    {
      id: 'CS-VIZ-002',
      deviceId: 'CS-AP-VIZ-01',
      timestamp: now - 35 * 60 * 1000,
      latitude: 16.502840,
      longitude: 80.643210,
      streetName: 'Bandar Road - DV Manor Junction',
      confidence: 0.89,
      severity: 'HIGH',
      bbox: [90, 80, 230, 150],
      snapshot: createPotholeThumbnailSvg('crater', 'Bandar Road - DV Manor'),
      telemetry: { speedKmph: 36, heading: 92, detector: 'YOLOv8n-Pothole' },
      status: 'verified',
      priority: 'P2-HIGH',
      assignedAuthority: 'AP Roads & Buildings (R&B) Dept',
      notes: 'Verified by Field Inspector K. Murthy. Bitumen patching scheduled for night shift.',
      verifiedAt: now - 20 * 60 * 1000,
      reviewerName: 'K. Murthy (Inspector)',
    },
    {
      id: 'CS-VIZ-003',
      deviceId: 'CS-AP-VIZ-02',
      timestamp: now - 52 * 60 * 1000,
      latitude: 16.509820,
      longitude: 80.631540,
      streetName: 'Bandar Road - Governorpet (Opp. Trendset)',
      confidence: 0.82,
      severity: 'HIGH',
      bbox: [100, 90, 220, 155],
      snapshot: createPotholeThumbnailSvg('cluster', 'Governorpet Main Rd'),
      telemetry: { speedKmph: 28, heading: 90, detector: 'CivicSense-Edge-CV' },
      status: 'pending_verification',
      priority: 'P2-HIGH',
      assignedAuthority: 'Vijayawada Municipal Corporation (VMC)',
      notes: 'Pothole cluster near bus bay. Surface asphalt crumbling.',
    },
    {
      id: 'CS-VIZ-004',
      deviceId: 'CS-AP-VIZ-01',
      timestamp: now - 78 * 60 * 1000,
      latitude: 16.506220,
      longitude: 80.605330,
      streetName: 'Prakasam Barrage Approach Road',
      confidence: 0.91,
      severity: 'CRITICAL',
      bbox: [75, 65, 245, 165],
      snapshot: createPotholeThumbnailSvg('deep_pothole', 'Prakasam Barrage Entry'),
      telemetry: { speedKmph: 20, heading: 85, detector: 'YOLOv8n-Pothole' },
      status: 'repaired',
      priority: 'P1-CRITICAL',
      assignedAuthority: 'Irrigation & R&B Joint Wing',
      notes: 'Cold mix asphalt patch completed by Quick Response Vehicle QRV-04.',
      verifiedAt: now - 45 * 60 * 1000,
      reviewerName: 'V. Raman (Superintending Eng.)',
    },
    {
      id: 'CS-VIZ-005',
      deviceId: 'CS-AP-VIZ-03',
      timestamp: now - 95 * 60 * 1000,
      latitude: 16.520410,
      longitude: 80.669830,
      streetName: 'Ramavarappadu Ring (NH16 Slip Road)',
      confidence: 0.77,
      severity: 'MODERATE',
      bbox: [110, 85, 210, 140],
      snapshot: createPotholeThumbnailSvg('crater', 'Ramavarappadu Ring'),
      telemetry: { speedKmph: 42, heading: 45, detector: 'CivicSense-Edge-CV' },
      status: 'pending_verification',
      priority: 'P3-MODERATE',
      assignedAuthority: 'NHAI Vijayawada Project Unit',
      notes: 'Joint expansion edge spalling on overbridge slip road.',
    },
    {
      id: 'CS-VIZ-006',
      deviceId: 'CS-AP-VIZ-02',
      timestamp: now - 120 * 60 * 1000,
      latitude: 16.495030,
      longitude: 80.682020,
      streetName: 'Auto Nagar 100ft Road',
      confidence: 0.68,
      severity: 'LOW',
      bbox: [120, 100, 200, 145],
      snapshot: createPotholeThumbnailSvg('crack', 'Auto Nagar Industrial Area'),
      telemetry: { speedKmph: 31, heading: 110, detector: 'CivicSense-Edge-CV' },
      status: 'rejected',
      priority: 'P4-LOW',
      assignedAuthority: 'APIIC / VMC Industrial Zone',
      notes: 'Reviewed by Triage Officer: False detection caused by wet tar sealant strip.',
      verifiedAt: now - 80 * 60 * 1000,
      reviewerName: 'Officer S. Rao (VMC)',
    },
  ];
}

let database: DetectionRecord[] = createInitialSeedData();
let totalDuplicatesFiltered = 42; // Simulated count of bandwidth-saving duplicate suppresses

export function getAllDetections(filters?: {
  status?: string;
  severity?: string;
  search?: string;
}): DetectionRecord[] {
  let list = [...database];

  if (filters?.status && filters.status !== 'all') {
    list = list.filter((d) => d.status === filters.status);
  }

  if (filters?.severity && filters.severity !== 'all') {
    list = list.filter((d) => d.severity === filters.severity);
  }

  if (filters?.search) {
    const s = filters.search.toLowerCase();
    list = list.filter(
      (d) =>
        d.streetName.toLowerCase().includes(s) ||
        d.id.toLowerCase().includes(s) ||
        d.deviceId.toLowerCase().includes(s) ||
        (d.notes && d.notes.toLowerCase().includes(s))
    );
  }

  // Newest first
  return list.sort((a, b) => b.timestamp - a.timestamp);
}

export function addDetection(candidate: {
  deviceId: string;
  latitude: number;
  longitude: number;
  streetName: string;
  confidence: number;
  severity: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';
  bbox: [number, number, number, number];
  snapshot: string;
  telemetry: { speedKmph: number; heading: number; detector?: string };
  timestamp?: number;
}): { deduplicated: boolean; reason?: string; detection: DetectionRecord } {
  const ts = candidate.timestamp || Date.now();

  // Edge and Server Deduplication: Check if there's an existing detection within 10 meters and 30 seconds
  for (const existing of database) {
    const timeDiffSeconds = Math.abs(ts - existing.timestamp) / 1000;
    if (timeDiffSeconds <= 30) {
      const dist = calculateHaversineDistance(
        candidate.latitude,
        candidate.longitude,
        existing.latitude,
        existing.longitude
      );
      if (dist <= 10) {
        totalDuplicatesFiltered++;
        existing.dedupCount = (existing.dedupCount || 1) + 1;
        return {
          deduplicated: true,
          reason: `Duplicate suppressed: Located ${dist.toFixed(1)}m from ${existing.id} within ${timeDiffSeconds.toFixed(1)}s`,
          detection: existing,
        };
      }
    }
  }

  // Not a duplicate -> Create new record
  const newId = `CS-VIZ-${String(database.length + 1).padStart(3, '0')}`;
  let priority: DetectionRecord['priority'] = 'P3-MODERATE';
  if (candidate.severity === 'CRITICAL') priority = 'P1-CRITICAL';
  else if (candidate.severity === 'HIGH') priority = 'P2-HIGH';
  else if (candidate.severity === 'LOW') priority = 'P4-LOW';

  const newRecord: DetectionRecord = {
    id: newId,
    deviceId: candidate.deviceId,
    timestamp: ts,
    latitude: candidate.latitude,
    longitude: candidate.longitude,
    streetName: candidate.streetName,
    confidence: candidate.confidence,
    severity: candidate.severity,
    bbox: candidate.bbox,
    snapshot: candidate.snapshot || createPotholeThumbnailSvg('deep_pothole', candidate.streetName),
    telemetry: candidate.telemetry,
    status: 'pending_verification',
    priority,
    assignedAuthority: 'Vijayawada Municipal Corporation (VMC) Roads Division',
    notes: 'Auto-ingested from Edge Device AI. Pending inspector verification.',
  };

  database.unshift(newRecord);
  return { deduplicated: false, detection: newRecord };
}

export function verifyDetection(
  id: string,
  update: {
    status?: 'pending_verification' | 'verified' | 'rejected' | 'repaired';
    priority?: 'P1-CRITICAL' | 'P2-HIGH' | 'P3-MODERATE' | 'P4-LOW';
    assignedAuthority?: string;
    notes?: string;
    reviewerName?: string;
  }
): DetectionRecord | null {
  const index = database.findIndex((d) => d.id === id);
  if (index === -1) return null;

  const current = database[index];
  const updated: DetectionRecord = {
    ...current,
    status: update.status || current.status,
    priority: update.priority || current.priority,
    assignedAuthority: update.assignedAuthority || current.assignedAuthority,
    notes: update.notes !== undefined ? update.notes : current.notes,
    reviewerName: update.reviewerName || current.reviewerName || 'Officer S. Rao (VMC)',
    verifiedAt: Date.now(),
  };

  database[index] = updated;
  return updated;
}

export function getMunicipalStats() {
  const total = database.length;
  const pending = database.filter((d) => d.status === 'pending_verification').length;
  const verified = database.filter((d) => d.status === 'verified').length;
  const repaired = database.filter((d) => d.status === 'repaired').length;
  const rejected = database.filter((d) => d.status === 'rejected').length;

  const critical = database.filter((d) => d.severity === 'CRITICAL').length;
  const high = database.filter((d) => d.severity === 'HIGH').length;
  const moderate = database.filter((d) => d.severity === 'MODERATE').length;
  const low = database.filter((d) => d.severity === 'LOW').length;

  // Road Condition Index for Vijayawada Corridor (8.4 km total monitored length)
  const rciCalc = calculateRoadConditionIndex(8.4, { critical, high, moderate, low });

  // Estimated municipal repair cost (INR ₹3,500 for critical deep craters, ₹1,800 for high, ₹850 for moderate)
  const estimatedCostInr = critical * 3500 + high * 1800 + moderate * 850;

  return {
    totalDetections: total,
    pendingVerification: pending,
    verifiedCount: verified,
    repairedCount: repaired,
    rejectedCount: rejected,
    duplicatesFiltered: totalDuplicatesFiltered,
    severityBreakdown: { critical, high, moderate, low },
    roadConditionIndex: rciCalc.rci,
    roadConditionRating: rciCalc.rating,
    monitoredDistanceKm: 8.4,
    estimatedCostInr,
  };
}

export function resetDemoData() {
  database = createInitialSeedData();
  totalDuplicatesFiltered = 42;
}

export function exportWorkOrdersCSV(): string {
  const headers = [
    'Work Order ID',
    'Status',
    'Priority',
    'Latitude',
    'Longitude',
    'Street / Corridor',
    'Severity',
    'AI Confidence',
    'Detected At',
    'Assigned Authority',
    'Reviewer',
    'Field Notes',
  ];

  const rows = database.map((d) => [
    `"${d.id}"`,
    `"${d.status.toUpperCase()}"`,
    `"${d.priority}"`,
    d.latitude.toFixed(6),
    d.longitude.toFixed(6),
    `"${d.streetName.replace(/"/g, '""')}"`,
    `"${d.severity}"`,
    `"${Math.round(d.confidence * 100)}%"`,
    `"${new Date(d.timestamp).toISOString()}"`,
    `"${d.assignedAuthority}"`,
    `"${d.reviewerName || 'Unassigned'}"`,
    `"${(d.notes || '').replace(/"/g, '""')}"`,
  ]);

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
}
