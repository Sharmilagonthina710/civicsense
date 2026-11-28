import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateHaversineDistance,
  isDuplicateDetection,
  interpolateRoutePosition,
  calculateRoadConditionIndex,
  GpsCoordinate,
} from './geo_dedup';

test('Haversine distance between known coordinates in Vijayawada', () => {
  // Benz Circle (approx 16.5002, 80.6475) to DV Manor / Bandar Rd (approx 16.5015, 80.6450)
  const dist = calculateHaversineDistance(16.5002, 80.6475, 16.5015, 80.6450);
  // Distance should be around 300m
  assert.ok(dist > 250 && dist < 350, `Distance was ${dist}`);

  // Same coordinates should have 0 distance
  assert.equal(calculateHaversineDistance(16.5002, 80.6475, 16.5002, 80.6475), 0);
});

test('Deduplication correctly detects duplicate within 10 meters and 30 seconds', () => {
  const baseTime = 1700000000000;
  const recentDetections = [
    {
      latitude: 16.500200,
      longitude: 80.647500,
      timestamp: baseTime,
    },
  ];

  // 1. Candidate within 4 meters and 10 seconds later -> DUPLICATE
  // 1 degree lat is ~111km, so 0.00003 deg is ~3.3m
  const candidateDup = {
    latitude: 16.500230,
    longitude: 80.647500,
    timestamp: baseTime + 10000, // 10s later
  };
  const resultDup = isDuplicateDetection(candidateDup, recentDetections, 10, 30);
  assert.equal(resultDup.isDuplicate, true);
  assert.ok(resultDup.distanceMeters < 10);
  assert.equal(resultDup.timeDiffSeconds, 10);

  // 2. Candidate within 4 meters but 45 seconds later (> 30s) -> NOT DUPLICATE (New detection, e.g. return trip)
  const candidateLate = {
    latitude: 16.500230,
    longitude: 80.647500,
    timestamp: baseTime + 45000, // 45s later
  };
  const resultLate = isDuplicateDetection(candidateLate, recentDetections, 10, 30);
  assert.equal(resultLate.isDuplicate, false);

  // 3. Candidate 50 meters away within 10 seconds -> NOT DUPLICATE (Distinct pothole down the road)
  const candidateFar = {
    latitude: 16.500650, // ~50m away
    longitude: 80.647500,
    timestamp: baseTime + 10000,
  };
  const resultFar = isDuplicateDetection(candidateFar, recentDetections, 10, 30);
  assert.equal(resultFar.isDuplicate, false);
});

test('Interpolate route position moves smoothly along waypoints', () => {
  const waypoints: GpsCoordinate[] = [
    { lat: 16.5000, lng: 80.6400, streetName: 'Bandar Road Start' },
    { lat: 16.5050, lng: 80.6450, streetName: 'Benz Circle' },
  ];

  const start = interpolateRoutePosition(waypoints, 0);
  assert.equal(start.coord.lat, 16.5000);
  assert.equal(start.coord.lng, 80.6400);

  const mid = interpolateRoutePosition(waypoints, 0.5);
  assert.equal(mid.coord.lat, 16.5025);
  assert.equal(mid.coord.lng, 80.6425);

  const end = interpolateRoutePosition(waypoints, 1.0);
  assert.equal(end.coord.lat, 16.5050);
  assert.equal(end.coord.lng, 80.6450);
});

test('Calculate Road Condition Index calculates penalties correctly', () => {
  // Road with 0 potholes should have RCI 100
  const perfectRoad = calculateRoadConditionIndex(5, { critical: 0, high: 0, moderate: 0, low: 0 });
  assert.equal(perfectRoad.rci, 100);
  assert.equal(perfectRoad.rating, 'GOOD');

  // Road with severe damage
  const damagedRoad = calculateRoadConditionIndex(2, { critical: 4, high: 5, moderate: 6, low: 2 });
  assert.ok(damagedRoad.rci < 50);
});
