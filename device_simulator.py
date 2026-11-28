#!/usr/bin/env python3
"""
CivicSense – AI-Powered Smart Pothole Detection & Road Monitoring System
Edge Device Simulator (Python 3.10+)

Simulates the onboard edge pipeline on a laptop or in-vehicle unit:
Camera -> AI Detection (YOLOv8 / OpenCV Demo) -> GPS Location (Vijayawada, AP)
-> Deduplication (10m / 30s) -> Cloud Server HTTP POST Transmission

Usage:
  python device_simulator.py --input webcam
  python device_simulator.py --input video.mp4 --route route_vijayawada.json
  python device_simulator.py --input ./images/ --server http://localhost:3000/api/detections
  python device_simulator.py --model demo --speed 2.0
"""

import argparse
import base64
import json
import math
import os
import sys
import time
from datetime import datetime
from pathlib import Path

# Optional libraries with friendly fallbacks
try:
    import cv2
    import numpy as np
except ImportError:
    print("\n[ERROR] OpenCV or NumPy is not installed.")
    print("Please run: pip install opencv-python numpy\n")
    sys.exit(1)

try:
    import requests
except ImportError:
    print("\n[ERROR] Requests library is not installed.")
    print("Please run: pip install requests\n")
    sys.exit(1)

# Check for Ultralytics YOLOv8
YOLO_AVAILABLE = False
try:
    from ultralytics import YOLO
    YOLO_AVAILABLE = True
except ImportError:
    YOLO_AVAILABLE = False


def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate distance in meters between two GPS coordinates."""
    r = 6371000.0  # Earth radius in meters
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)

    a = math.sin(delta_phi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2.0) ** 2
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return r * c


class RouteSimulator:
    """Simulates moving GPS coordinates along waypoints in Vijayawada, AP."""

    def __init__(self, route_file: str, speed_multiplier: float = 1.0):
        self.route_file = route_file
        self.speed_multiplier = speed_multiplier
        self.waypoints = []
        self.route_name = "Vijayawada Road Network"
        self.load_route()
        self.start_time = time.time()
        self.total_duration_sec = 180.0 / max(0.1, speed_multiplier)  # Loop every ~3 minutes

    def load_route(self):
        if os.path.exists(self.route_file):
            try:
                with open(self.route_file, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    self.waypoints = data.get("waypoints", [])
                    self.route_name = data.get("routeName", "Vijayawada Smart Corridor")
                    print(f"[GPS] Loaded {len(self.waypoints)} waypoints from '{self.route_file}' ({self.route_name})")
            except Exception as e:
                print(f"[GPS WARNING] Could not parse route file: {e}. Using fallback Vijayawada coordinates.")
                self._load_fallback()
        else:
            print(f"[GPS WARNING] Route file '{self.route_file}' not found. Using fallback Vijayawada coordinates.")
            self._load_fallback()

    def _load_fallback(self):
        self.waypoints = [
            {"lat": 16.5062, "lng": 80.6053, "streetName": "Prakasam Barrage Road", "speedKmph": 30},
            {"lat": 16.5085, "lng": 80.6200, "streetName": "Bandar Road (M.G. Road) West", "speedKmph": 35},
            {"lat": 16.5098, "lng": 80.6315, "streetName": "Governorpet / Trendset Mall", "speedKmph": 32},
            {"lat": 16.5028, "lng": 80.6432, "streetName": "Bandar Road - DV Manor", "speedKmph": 40},
            {"lat": 16.5002, "lng": 80.6475, "streetName": "Benz Circle Junction", "speedKmph": 25},
            {"lat": 16.5060, "lng": 80.6580, "streetName": "NH16 - Patamata", "speedKmph": 45},
            {"lat": 16.5204, "lng": 80.6698, "streetName": "Ramavarappadu Ring", "speedKmph": 38},
            {"lat": 16.4950, "lng": 80.6820, "streetName": "Auto Nagar 100ft Road", "speedKmph": 30},
        ]

    def get_current_location(self) -> dict:
        if not self.waypoints:
            return {"lat": 16.5002, "lng": 80.6475, "streetName": "Benz Circle", "speedKmph": 35, "heading": 90}

        elapsed = (time.time() - self.start_time) % self.total_duration_sec
        progress = elapsed / self.total_duration_sec

        scaled = progress * (len(self.waypoints) - 1)
        idx = int(scaled)
        frac = scaled - idx

        curr = self.waypoints[idx]
        nxt = self.waypoints[min(idx + 1, len(self.waypoints) - 1)]

        lat = curr["lat"] + (nxt["lat"] - curr["lat"]) * frac
        lng = curr["lng"] + (nxt["lng"] - curr["lng"]) * frac
        speed = curr.get("speedKmph", 35) + (nxt.get("speedKmph", 35) - curr.get("speedKmph", 35)) * frac

        # Heading angle
        d_lat = nxt["lat"] - curr["lat"]
        d_lng = nxt["lng"] - curr["lng"]
        heading = int((math.degrees(math.atan2(d_lng, d_lat)) + 360) % 360)

        return {
            "lat": round(lat, 6),
            "lng": round(lng, 6),
            "streetName": curr.get("streetName", "Vijayawada Arterial Road"),
            "speedKmph": round(speed, 1),
            "heading": heading,
            "landmark": curr.get("landmark", ""),
        }


class DeduplicationEngine:
    """Filters duplicate detections within 10 meters and 30 seconds."""

    def __init__(self, max_distance_m: float = 10.0, max_time_sec: float = 30.0):
        self.max_distance_m = max_distance_m
        self.max_time_sec = max_time_sec
        self.history = []  # list of dicts: {'lat', 'lng', 'timestamp'}

    def check_duplicate(self, lat: float, lng: float, current_ts: float) -> tuple[bool, str]:
        # Purge old history beyond 2 minutes to save memory
        self.history = [h for h in self.history if (current_ts - h["timestamp"]) < 120.0]

        for h in self.history:
            dt = current_ts - h["timestamp"]
            if dt <= self.max_time_sec:
                dist = haversine_distance(lat, lng, h["lat"], h["lng"])
                if dist <= self.max_distance_m:
                    return True, f"DUPLICATE REJECTED (Dist: {dist:.1f}m <= {self.max_distance_m}m, Δt: {dt:.1f}s <= {self.max_time_sec}s)"

        # Not a duplicate -> record in history
        self.history.append({"lat": lat, "lng": lng, "timestamp": current_ts})
        return False, "VALID NEW DETECTION"


class PotholeDetector:
    """AI Pothole Detector using YOLOv8 or OpenCV computer vision demo mode."""

    def __init__(self, model_path: str = "demo", conf_threshold: float = 0.45):
        self.model_path = model_path
        self.conf_threshold = conf_threshold
        self.mode = "demo"
        self.yolo_model = None

        if model_path != "demo" and YOLO_AVAILABLE:
            try:
                print(f"[AI MODEL] Attempting to load YOLOv8 model from '{model_path}'...")
                self.yolo_model = YOLO(model_path)
                self.mode = "yolo"
                print(f"[AI MODEL] Successfully loaded Ultralytics YOLOv8 model: {model_path}")
            except Exception as e:
                print(f"[AI MODEL WARNING] Could not load '{model_path}': {e}")
                print("[AI MODEL NOTICE] Falling back to OpenCV Computer Vision Demo Mode.")
                self.mode = "demo"
        else:
            if not YOLO_AVAILABLE and model_path != "demo":
                print("[AI MODEL NOTICE] 'ultralytics' library not found. Using OpenCV CV Demo Mode.")
            self.mode = "demo"

        if self.mode == "demo":
            print("-" * 70)
            print("[AI DEMO MODE ACTIVE] Using adaptive road morphology & contour detection.")
            print("Tip: To use a custom trained YOLO model:")
            print("  1. Train or download a YOLOv8 pothole weights file (e.g., 'best.pt')")
            print("  2. Run: python device_simulator.py --model best.pt")
            print("-" * 70)

    def detect(self, frame) -> list[dict]:
        """Returns list of detections: [{'bbox': [x1, y1, x2, y2], 'conf': float, 'severity': str}]"""
        h, w = frame.shape[:2]
        detections = []

        if self.mode == "yolo" and self.yolo_model is not None:
            results = self.yolo_model.predict(source=frame, conf=self.conf_threshold, verbose=False)
            for r in results:
                for box in r.boxes:
                    coords = box.xyxy[0].cpu().numpy().astype(int)
                    conf = float(box.conf[0].cpu().numpy())
                    # Determine severity based on confidence and box area
                    box_area = (coords[2] - coords[0]) * (coords[3] - coords[1])
                    frame_area = w * h
                    area_ratio = box_area / frame_area

                    if conf > 0.75 or area_ratio > 0.05:
                        severity = "CRITICAL"
                    elif conf > 0.60 or area_ratio > 0.025:
                        severity = "HIGH"
                    else:
                        severity = "MODERATE"

                    detections.append({
                        "bbox": coords.tolist(),
                        "conf": round(conf, 2),
                        "severity": severity,
                    })
        else:
            # OpenCV Computer Vision Demo Mode:
            # Focuses on the road region of interest (lower 60% of the camera view)
            # Detects darker road depressions / asphalt craters using adaptive thresholding and morphology
            roi_y_start = int(h * 0.40)
            roi = frame[roi_y_start:h, :]
            gray = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY)

            # Bilateral filter to smooth texture while keeping pothole edges sharp
            blurred = cv2.bilateralFilter(gray, 7, 50, 50)

            # Adaptive threshold looking for dark asphalt anomalies
            thresh = cv2.adaptiveThreshold(
                blurred, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 25, 6
            )

            # Morphological closing to fill minor gaps inside pothole boundaries
            kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
            closed = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel)

            contours, _ = cv2.findContours(closed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

            for cnt in contours:
                area = cv2.contourArea(cnt)
                # Filter noise and large frame boundaries
                if 800 < area < (w * h * 0.15):
                    x, y, bw, bh = cv2.boundingRect(cnt)
                    aspect_ratio = float(bw) / bh
                    # Potholes on perspective roads typically have aspect ratio between 0.8 and 3.5
                    if 0.7 <= aspect_ratio <= 4.0:
                        x1 = x
                        y1 = roi_y_start + y
                        x2 = x + bw
                        y2 = roi_y_start + y + bh

                        # Compute pseudo-confidence based on contour compactness and dark intensity
                        mask = np.zeros(gray.shape, dtype=np.uint8)
                        cv2.drawContours(mask, [cnt], -1, 255, -1)
                        mean_val = cv2.mean(gray, mask=mask)[0]

                        # Lower mean intensity (darker crater) => higher pothole confidence
                        conf = max(0.52, min(0.96, 1.0 - (mean_val / 220.0)))

                        if conf >= self.conf_threshold:
                            if conf > 0.82 or area > 6000:
                                severity = "CRITICAL"
                            elif conf > 0.70 or area > 3000:
                                severity = "HIGH"
                            else:
                                severity = "MODERATE"

                            detections.append({
                                "bbox": [x1, y1, x2, y2],
                                "conf": round(float(conf), 2),
                                "severity": severity,
                            })

        # Cap maximum detections per frame to top 3 highest confidence
        detections.sort(key=lambda d: d["conf"], reverse=True)
        return detections[:3]


def send_to_server(
    server_url: str,
    device_id: str,
    location: dict,
    detection: dict,
    frame_snapshot
) -> bool:
    """Send detection payload and snapshot to cloud server via HTTP POST."""
    try:
        # Encode snapshot to base64 JPEG
        success, encoded_img = cv2.imencode(".jpg", frame_snapshot, [cv2.IMWRITE_JPEG_QUALITY, 80])
        if not success:
            return False
        b64_image = "data:image/jpeg;base64," + base64.b64encode(encoded_img).decode("utf-8")

        payload = {
            "deviceId": device_id,
            "timestamp": int(time.time() * 1000),
            "latitude": location["lat"],
            "longitude": location["lng"],
            "streetName": location["streetName"],
            "confidence": detection["conf"],
            "severity": detection["severity"],
            "bbox": detection["bbox"],
            "snapshot": b64_image,
            "telemetry": {
                "speedKmph": location["speedKmph"],
                "heading": location["heading"],
                "detector": "Edge-YOLOv8" if detection.get("is_yolo") else "CivicSense-Edge-CV",
            },
        }

        resp = requests.post(server_url, json=payload, timeout=3.0)
        if resp.status_code in [200, 201]:
            print(f"[TRANSMISSION SUCCESS] Sent pothole at {location['lat']}, {location['lng']} ({location['streetName']}) -> HTTP {resp.status_code}")
            return True
        else:
            print(f"[TRANSMISSION WARNING] Server returned HTTP {resp.status_code}: {resp.text[:120]}")
            return False
    except Exception as e:
        print(f"[TRANSMISSION ERROR] Failed to connect to {server_url}: {e}")
        return False


def main():
    parser = argparse.ArgumentParser(description="CivicSense Edge Device Simulator")
    parser.add_argument("--input", default="webcam", help="Input source: 'webcam' (or 0), path to video file, or image folder")
    parser.add_argument("--route", default="route_vijayawada.json", help="Path to GPS route JSON file")
    parser.add_argument("--server", default="http://localhost:3000/api/detections", help="Cloud Server endpoint URL")
    parser.add_argument("--model", default="demo", help="Path to YOLOv8 weights (e.g. 'best.pt', 'yolov8n.pt') or 'demo'")
    parser.add_argument("--conf", type=float, default=0.50, help="Confidence threshold (0.1 - 1.0)")
    parser.add_argument("--device-id", default="CS-AP-VIZ-01", help="Device Identifier")
    parser.add_argument("--speed", type=float, default=1.0, help="Route simulation speed multiplier")
    parser.add_argument("--headless", action="store_true", help="Run without graphical preview window")
    args = parser.parse_args()

    print("\n" + "=" * 65)
    print("  CivicSense – Smart Pothole Detection & Road Monitoring")
    print("  'Smarter Roads. Safer Cities.'")
    print("=" * 65)
    print(f"Device ID:     {args.device_id}")
    print(f"Input Source:  {args.input}")
    print(f"Route File:    {args.route}")
    print(f"Cloud Server:  {args.server}")
    print(f"Detection AI:  {args.model} (Confidence >= {args.conf})")
    print(f"Deduplication: 10 meters / 30 seconds threshold active")
    print("=" * 65 + "\n")

    # Initialize components
    route_sim = RouteSimulator(args.route, speed_multiplier=args.speed)
    dedup = DeduplicationEngine(max_distance_m=10.0, max_time_sec=30.0)
    detector = PotholeDetector(model_path=args.model, conf_threshold=args.conf)

    # Initialize Video Capture
    is_image_folder = False
    image_files = []
    image_idx = 0

    if args.input.lower() in ["webcam", "0"]:
        cap = cv2.VideoCapture(0)
    elif os.path.isdir(args.input):
        is_image_folder = True
        exts = [".jpg", ".jpeg", ".png", ".bmp"]
        image_files = [str(p) for p in Path(args.input).glob("*") if p.suffix.lower() in exts]
        if not image_files:
            print(f"[ERROR] No valid images found in '{args.input}'")
            return
        print(f"[INPUT] Found {len(image_files)} test images in folder.")
        cap = None
    else:
        cap = cv2.VideoCapture(args.input)

    if not is_image_folder and (cap is None or not cap.isOpened()):
        print(f"[ERROR] Unable to open video/webcam input '{args.input}'.")
        print("Tip: If running on a system without a webcam, you can run in demo mode with a video or image file.")
        return

    # Snapshot directory
    os.makedirs("snapshots", exist_ok=True)

    fps_time = time.time()
    frame_count = 0
    fps = 0.0
    last_status = "IDLE - SCANNING ROAD"
    last_status_color = (0, 255, 0)

    try:
        while True:
            # Acquire frame
            if is_image_folder:
                img_path = image_files[image_idx]
                frame = cv2.imread(img_path)
                image_idx = (image_idx + 1) % len(image_files)
                time.sleep(0.5)
            else:
                ret, frame = cap.read()
                if not ret:
                    # Loop video if end reached
                    cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                    ret, frame = cap.read()
                    if not ret:
                        break

            frame_count += 1
            now = time.time()
            if (now - fps_time) >= 1.0:
                fps = frame_count / (now - fps_time)
                frame_count = 0
                fps_time = now

            # 1. Get GPS Location
            location = route_sim.get_current_location()

            # 2. Run AI Detection
            detections = detector.detect(frame)

            # 3. Process Detections & Deduplication
            for det in detections:
                bbox = det["bbox"]
                conf = det["conf"]
                sev = det["severity"]

                # Check deduplication rule (10 meters and 30 seconds)
                is_dup, reason = dedup.check_duplicate(location["lat"], location["lng"], now)

                if is_dup:
                    last_status = reason
                    last_status_color = (0, 165, 255)  # Orange
                else:
                    last_status = f"DETECTED {sev} ({int(conf*100)}%) -> TRANSMITTING..."
                    last_status_color = (0, 0, 255)  # Red

                    # Save local snapshot
                    ts_str = datetime.now().strftime("%Y%m%d_%H%M%S")
                    snap_filename = f"snapshots/{args.device_id}_{ts_str}.jpg"
                    cv2.imwrite(snap_filename, frame)

                    # Send to cloud server
                    send_to_server(args.server, args.device_id, location, det, frame)

                # Draw bounding box
                box_color = (0, 0, 255) if sev == "CRITICAL" else (0, 140, 255)
                cv2.rectangle(frame, (bbox[0], bbox[1]), (bbox[2], bbox[3]), box_color, 2)
                label = f"POTHOLE {int(conf*100)}% [{sev}]"
                cv2.putText(frame, label, (bbox[0], max(20, bbox[1] - 8)), cv2.FONT_HERSHEY_SIMPLEX, 0.55, box_color, 2)

            # Draw HUD Telemetry Overlay on Preview
            h_f, w_f = frame.shape[:2]
            overlay = frame.copy()
            # Top HUD bar
            cv2.rectangle(overlay, (0, 0), (w_f, 75), (15, 23, 42), -1)
            # Bottom HUD bar
            cv2.rectangle(overlay, (0, h_f - 40), (w_f, h_f), (15, 23, 42), -1)
            cv2.addWeighted(overlay, 0.75, frame, 0.25, 0, frame)

            # Title & Device Info
            cv2.putText(frame, "CIVICSENSE EDGE AI", (15, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (0, 255, 255), 2)
            cv2.putText(frame, f"ID: {args.device_id} | FPS: {fps:.1f} | Model: {detector.mode.upper()}", (15, 55), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (200, 200, 200), 1)

            # GPS telemetry
            gps_text = f"GPS: {location['lat']:.5f}N, {location['lng']:.5f}E | Speed: {location['speedKmph']} km/h"
            cv2.putText(frame, gps_text, (w_f - 420, 25), cv2.FONT_HERSHEY_SIMPLEX, 0.48, (255, 255, 255), 1)
            cv2.putText(frame, f"Corridor: {location['streetName'][:30]}", (w_f - 420, 55), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (100, 200, 255), 1)

            # Bottom status
            cv2.putText(frame, f"STATUS: {last_status}", (15, h_f - 14), cv2.FONT_HERSHEY_SIMPLEX, 0.48, last_status_color, 1)
            cv2.putText(frame, "[Press 'p' Test Anomaly | 'q' Quit]", (w_f - 260, h_f - 14), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (180, 180, 180), 1)

            # Display Preview
            if not args.headless:
                cv2.imshow("CivicSense – Live Dashcam AI Preview", frame)
                key = cv2.waitKey(20) & 0xFF
                if key == ord("q"):
                    print("\n[USER] Terminating simulator.")
                    break
                elif key == ord("p"):
                    # Manual test pothole trigger
                    print("[USER] Manual pothole anomaly injected for test!")
                    sim_box = [int(w_f * 0.35), int(h_f * 0.65), int(w_f * 0.65), int(h_f * 0.88)]
                    mock_det = {"bbox": sim_box, "conf": 0.94, "severity": "CRITICAL"}
                    is_dup, reason = dedup.check_duplicate(location["lat"], location["lng"], now)
                    if not is_dup:
                        send_to_server(args.server, args.device_id, location, mock_det, frame)
                    else:
                        print(f"[EDGE DEDUP] {reason}")

    except KeyboardInterrupt:
        print("\n[USER] Stopping simulator.")
    finally:
        if cap is not None:
            cap.release()
        if not args.headless:
            cv2.destroyAllWindows()
        print("[SHUTDOWN] CivicSense Edge Simulator stopped cleanly.")


if __name__ == "__main__":
    main()
