import express from 'express';
const router = express.Router();

import {
  searchCase,
  searchValidation,
  getCaseTypes,
  getFilingYears,
  downloadPdf,
} from '../controllers/caseController.js';

import {
  getHistory,
  getQueryDetails,
  getStats,
  deleteQuery,
} from '../controllers/historyController.js';

// Case search routes
router.post('/search', searchValidation, searchCase);
router.get('/case-types', getCaseTypes);
router.get('/filing-years', getFilingYears);
router.get('/download-pdf', downloadPdf);

// History routes
router.get('/history', getHistory);
router.get('/history/:id', getQueryDetails);
router.get('/stats', getStats);
router.delete('/history/:id', deleteQuery);

// Health check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Court Data Fetcher API is running',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

export default router;