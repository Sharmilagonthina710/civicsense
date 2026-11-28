export interface GpsCoordinate {
  lat: number;
  lng: number;
  streetName?: string;
}

export interface DetectionRecord {
  id: string;
  deviceId: string;
  timestamp: number;
  latitude: number;
  longitude: number;
  streetName: string;
  confidence: number;
  severity: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';
  bbox: [number, number, number, number];
  snapshot: string;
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

export interface MunicipalStats {
  totalDetections: number;
  pendingVerification: number;
  verifiedCount: number;
  repairedCount: number;
  rejectedCount: number;
  duplicatesFiltered: number;
  severityBreakdown: {
    critical: number;
    high: number;
    moderate: number;
    low: number;
  };
  roadConditionIndex: number;
  roadConditionRating: 'GOOD' | 'FAIR' | 'POOR' | 'CRITICAL';
  monitoredDistanceKm: number;
  estimatedCostInr: number;
}

export interface RouteWaypoint {
  step: number;
  lat: number;
  lng: number;
  streetName: string;
  speedKmph: number;
  landmark?: string;
}

export interface RouteData {
  routeName: string;
  city: string;
  state: string;
  country: string;
  totalLengthKm: number;
  defaultSpeedKmph: number;
  waypoints: RouteWaypoint[];
}
