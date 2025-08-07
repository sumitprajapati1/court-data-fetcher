import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const router = express.Router();

// Serve main dashboard
router.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../../public/index.html'));
});

// Serve history page
router.get('/history', (req, res) => {
  res.sendFile(path.join(__dirname, '../../public/history.html'));
});

// Serve stats page
router.get('/stats', (req, res) => {
  res.sendFile(path.join(__dirname, '../../public/stats.html'));
});

export default router;