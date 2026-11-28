/**
 * Pure calculation logic for CivicSense:
 * - Haversine distance calculation (in meters)
 * - Edge detection deduplication rule (10m and 30s threshold)
 * - Route coordinate interpolation
 * - Municipal Road Condition Index (RCI) calculation
 */

export interface GpsCoordinate {
  lat: number;
  lng: number;
  streetName?: string;
}

export interface DetectionEvent {
  id?: string;
  timestamp: number; // Unix timestamp in ms
  latitude: number;
  longitude: number;
  confidence: number;
  severity: 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';
  deviceId: string;
}

/**
 * Calculate the great-circle distance between two GPS coordinates using the Haversine formula.
 * Returns distance in meters.
 */
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export interface DedupCheckResult {
  isDuplicate: boolean;
  distanceMeters: number;
  timeDiffSeconds: number;
  reason?: string;
}

/**
 * Checks if a candidate detection is a duplicate of any recent detection.
 * Standard CivicSense Edge Rule: duplicate if within maxDistanceMeters (default 10m)
 * AND within maxTimeSeconds (default 30s).
 */
export function isDuplicateDetection(
  candidate: { latitude: number; longitude: number; timestamp: number },
  recentDetections: Array<{ latitude: number; longitude: number; timestamp: number }>,
  maxDistanceMeters = 10,
  maxTimeSeconds = 30
): DedupCheckResult {
  for (const prev of recentDetections) {
    const timeDiffSeconds = Math.abs(candidate.timestamp - prev.timestamp) / 1000;
    if (timeDiffSeconds <= maxTimeSeconds) {
      const distanceMeters = calculateHaversineDistance(
        candidate.latitude,
        candidate.longitude,
        prev.latitude,
        prev.longitude
      );
      if (distanceMeters <= maxDistanceMeters) {
        return {
          isDuplicate: true,
          distanceMeters: Math.round(distanceMeters * 10) / 10,
          timeDiffSeconds: Math.round(timeDiffSeconds * 10) / 10,
          reason: `Within ${distanceMeters.toFixed(1)}m (< ${maxDistanceMeters}m) and ${timeDiffSeconds.toFixed(1)}s (< ${maxTimeSeconds}s)`,
        };
      }
    }
  }

  // Find minimum distance for telemetry inspection
  let minDistance = Infinity;
  let minTime = Infinity;
  for (const prev of recentDetections) {
    const d = calculateHaversineDistance(
      candidate.latitude,
      candidate.longitude,
      prev.latitude,
      prev.longitude
    );
    const t = Math.abs(candidate.timestamp - prev.timestamp) / 1000;
    if (d < minDistance) {
      minDistance = d;
      minTime = t;
    }
  }

  return {
    isDuplicate: false,
    distanceMeters: minDistance === Infinity ? 0 : Math.round(minDistance * 10) / 10,
    timeDiffSeconds: minTime === Infinity ? 0 : Math.round(minTime * 10) / 10,
  };
}

/**
 * Interpolate position along a series of route coordinates given a progress ratio (0 to 1).
 */
export function interpolateRoutePosition(
  waypoints: GpsCoordinate[],
  progress: number // 0 to 1
): { coord: GpsCoordinate; headingDegrees: number } {
  if (!waypoints || waypoints.length === 0) {
    return { coord: { lat: 16.5062, lng: 80.648 }, headingDegrees: 0 };
  }
  if (waypoints.length === 1 || progress <= 0) {
    return { coord: waypoints[0], headingDegrees: 0 };
  }
  if (progress >= 1) {
    return { coord: waypoints[waypoints.length - 1], headingDegrees: 0 };
  }

  const scaledIndex = progress * (waypoints.length - 1);
  const index = Math.floor(scaledIndex);
  const fraction = scaledIndex - index;

  const current = waypoints[index];
  const next = waypoints[Math.min(index + 1, waypoints.length - 1)];

  const lat = current.lat + (next.lat - current.lat) * fraction;
  const lng = current.lng + (next.lng - current.lng) * fraction;

  // Bearing in degrees
  const y = Math.sin(((next.lng - current.lng) * Math.PI) / 180) * Math.cos((next.lat * Math.PI) / 180);
  const x =
    Math.cos((current.lat * Math.PI) / 180) * Math.sin((next.lat * Math.PI) / 180) -
    Math.sin((current.lat * Math.PI) / 180) *
      Math.cos((next.lat * Math.PI) / 180) *
      Math.cos(((next.lng - current.lng) * Math.PI) / 180);
  const heading = (Math.atan2(y, x) * 180) / Math.PI;

  return {
    coord: {
      lat: Math.round(lat * 1000000) / 1000000,
      lng: Math.round(lng * 1000000) / 1000000,
      streetName: current.streetName || next.streetName,
    },
    headingDegrees: Math.round((heading + 360) % 360),
  };
}

/**
 * Computes municipal Road Condition Index (RCI) from 0 to 100 (100 = perfect road, < 50 = critical distress).
 */
export function calculateRoadConditionIndex(
  roadLengthKm: number,
  potholeCounts: { critical: number; high: number; moderate: number; low: number }
): { rci: number; rating: 'GOOD' | 'FAIR' | 'POOR' | 'CRITICAL' } {
  if (roadLengthKm <= 0) roadLengthKm = 1;
  // Deductions per pothole per km
  const weightedDeductions =
    potholeCounts.critical * 18 +
    potholeCounts.high * 10 +
    potholeCounts.moderate * 5 +
    potholeCounts.low * 2;

  const penalty = weightedDeductions / roadLengthKm;
  const rci = Math.max(10, Math.min(100, Math.round(100 - penalty)));

  let rating: 'GOOD' | 'FAIR' | 'POOR' | 'CRITICAL' = 'GOOD';
  if (rci < 40) rating = 'CRITICAL';
  else if (rci < 65) rating = 'POOR';
  else if (rci < 82) rating = 'FAIR';

  return { rci, rating };
}
