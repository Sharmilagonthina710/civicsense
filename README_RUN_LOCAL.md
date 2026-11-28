# CivicSense – AI-Powered Smart Pothole Detection and Road Monitoring System
> *"Smarter Roads. Safer Cities."*

## 1. Laptop Simulation Pipeline
```
[Camera / Video / Images]
           │
           ▼
[AI Pothole Detection (YOLOv8 / OpenCV Demo)]
           │
           ▼
[GPS Location Simulator (Vijayawada, AP Route)]
           │
           ▼
[Deduplication Filter (10m / 30s Window)]
           │
           ▼ (HTTP POST /api/detections)
[CivicSense Cloud Server]
           │
           ▼
[GIS Monitoring Dashboard & Human Verification Portal]
```

---

## 2. Quick Start on Laptop (Windows, macOS, Linux)

### Prerequisites:
- Python 3.10 or newer (No GPU required, runs smoothly on CPU).
- Web dashboard running at `http://localhost:3000`.

### Step 1: Install Python Dependencies
```bash
pip install -r requirements.txt
```
*(If you do not want to install `ultralytics`, OpenCV Computer Vision Demo Mode works automatically without any extra installations!)*

---

### Step 2: Choose Your Input Source

#### Option A: Run with Laptop Webcam
```bash
python device_simulator.py --input webcam --route route_vijayawada.json
```

#### Option B: Run with a Road Video File
```bash
python device_simulator.py --input my_road_drive.mp4 --route route_vijayawada.json
```

#### Option C: Run with a Folder of Images
```bash
python device_simulator.py --input ./sample_images/ --route route_vijayawada.json
```

#### Option D: Test with OpenCV CV Demo Mode (No PyTorch/YOLO needed)
```bash
python device_simulator.py --model demo --speed 2.0
```

---

## 3. How to Plug in a Custom-Trained YOLOv8 Model

CivicSense is ready for custom-trained models:
1. Train a model on the Roboflow Pothole dataset or custom road imagery:
   ```bash
   yolo detect train data=potholes.yaml model=yolov8n.pt epochs=50 imgsz=640
   ```
2. Copy `best.pt` to this folder.
3. Run the simulator with:
   ```bash
   python device_simulator.py --model best.pt --conf 0.55
   ```

---

## 4. Live Demo Features
- **Real-Time Deduplication**: If multiple potholes are detected within 10 meters and 30 seconds of an existing detection, the edge device suppresses transmission, preserving network bandwidth and cloud database sanity.
- **GPS Coordinates**: Smoothly tracks through major Vijayawada corridors:
  - Prakasam Barrage
  - Bandar Road (M.G. Road)
  - Governorpet
  - Benz Circle Flyover
  - Patamata
  - Ramavarappadu Ring
  - Auto Nagar 100ft Road
- **Keyboard Shortcuts during Preview Window**:
  - `p` : Inject manual pothole anomaly test
  - `q` : Safely quit simulator
