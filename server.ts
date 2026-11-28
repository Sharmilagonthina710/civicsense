import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import {
  getAllDetections,
  addDetection,
  verifyDetection,
  getMunicipalStats,
  resetDemoData,
  exportWorkOrdersCSV,
} from './src/server/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// CORS headers for external devices / Python simulator running on laptop
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// --- API Endpoints ---

// Get all detections with optional filters
app.get('/api/detections', (req, res) => {
  const { status, severity, search } = req.query;
  const detections = getAllDetections({
    status: status as string,
    severity: severity as string,
    search: search as string,
  });
  res.json({ success: true, count: detections.length, data: detections });
});

// Ingest new detection from edge device
app.post('/api/detections', (req, res) => {
  try {
    const {
      deviceId,
      latitude,
      longitude,
      streetName,
      confidence,
      severity,
      bbox,
      snapshot,
      telemetry,
      timestamp,
    } = req.body;

    if (!latitude || !longitude) {
      return res.status(400).json({ success: false, error: 'latitude and longitude are required' });
    }

    const result = addDetection({
      deviceId: deviceId || 'CS-AP-VIZ-01',
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      streetName: streetName || 'Vijayawada Corridor',
      confidence: parseFloat(confidence) || 0.85,
      severity: severity || 'HIGH',
      bbox: bbox || [100, 150, 400, 350],
      snapshot: snapshot || '',
      telemetry: telemetry || { speedKmph: 35, heading: 90 },
      timestamp: timestamp ? parseInt(timestamp, 10) : Date.now(),
    });

    if (result.deduplicated) {
      return res.status(200).json({
        success: true,
        deduplicated: true,
        message: result.reason,
        detection: result.detection,
      });
    }

    return res.status(201).json({
      success: true,
      deduplicated: false,
      message: 'Detection logged and queued for human verification',
      detection: result.detection,
    });
  } catch (err: any) {
    console.error('Error ingesting detection:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Human Verification & Triage
app.patch('/api/detections/:id/verify', (req, res) => {
  const { id } = req.params;
  const { status, priority, assignedAuthority, notes, reviewerName } = req.body;

  const updated = verifyDetection(id, {
    status,
    priority,
    assignedAuthority,
    notes,
    reviewerName: reviewerName || 'Officer S. Rao (VMC)',
  });

  if (!updated) {
    return res.status(404).json({ success: false, error: 'Detection not found' });
  }

  res.json({ success: true, detection: updated });
});

// Municipal statistics & Road Condition Index
app.get('/api/stats', (req, res) => {
  const stats = getMunicipalStats();
  res.json({ success: true, data: stats });
});

// GPS route for Vijayawada
app.get('/api/routes', (req, res) => {
  try {
    const routePath = path.resolve(__dirname, 'route_vijayawada.json');
    if (fs.existsSync(routePath)) {
      const data = JSON.parse(fs.readFileSync(routePath, 'utf-8'));
      return res.json({ success: true, data });
    }
  } catch (err) {
    console.error('Error reading route file:', err);
  }
  res.status(404).json({ success: false, error: 'Route file not found' });
});

// Work order CSV export
app.get('/api/export', (req, res) => {
  const csv = exportWorkOrdersCSV();
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="civicsense_vijayawada_potholes.csv"');
  res.send(csv);
});

// Reset demo seed data
app.post('/api/reset-demo', (req, res) => {
  resetDemoData();
  res.json({ success: true, message: 'Demo data reset successfully.' });
});

// --- Vite / Static Frontend Integration ---
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        host: '0.0.0.0',
        port: Number(PORT),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`[CivicSense Server] Running on http://0.0.0.0:${PORT}`);
    console.log(`[CivicSense Server] Cloud API endpoint: http://localhost:${PORT}/api/detections`);
  });
}

startServer().catch((err) => {
  console.error('[CivicSense Server] Startup failure:', err);
});
