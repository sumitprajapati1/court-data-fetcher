import { body, validationResult } from 'express-validator';
import CourtScraper from '../services/scraper.js';
import Query from '../models/Query.js';

// Validation rules
const searchValidation = [
  body('caseType')
    .notEmpty()
    .withMessage('Case type is required')
    .isLength({ min: 1, max: 50 })
    .withMessage('Case type must be between 1 and 50 characters'),
  
  body('caseNumber')
    .notEmpty()
    .withMessage('Case number is required')
    .isLength({ min: 1, max: 20 })
    .withMessage('Case number must be between 1 and 20 characters')
    .matches(/^[0-9]+$/)
    .withMessage('Case number must contain only numbers'),
  
  body('filingYear')
    .notEmpty()
    .withMessage('Filing year is required')
    .isInt({ min: 2000, max: new Date().getFullYear() })
    .withMessage(`Filing year must be between 2000 and ${new Date().getFullYear()}`),
];

// Search case endpoint
const searchCase = async (req, res) => {
  const startTime = Date.now();
  const scraper = new CourtScraper();
  
  try {
    // Validate input
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array(),
      });
    }

    const { caseType, caseNumber, filingYear } = req.body;
    const ipAddress = req.ip || req.connection.remoteAddress;

    console.log(`Received search request: ${caseType} ${caseNumber}/${filingYear} from ${ipAddress}`);

    // Create query record
    const query = await Query.create({
      caseType,
      caseNumber,
      filingYear,
      status: 'pending',
      ipAddress,
    });

    try {
      // Perform the search
      const result = await scraper.searchCase(caseType, caseNumber, filingYear);
      const executionTime = Date.now() - startTime;

      if (result.success) {
        // Update query with success
        await query.update({
          status: 'success',
          responseData: result.data,
          executionTime,
        });

        res.json({
          success: true,
          message: 'Case information retrieved successfully',
          data: {
            queryId: query.id,
            caseInfo: result.data,
            executionTime,
          },
        });
      } else {
        // Update query with error
        await query.update({
          status: 'error',
          errorMessage: result.error,
          executionTime,
        });

        res.status(404).json({
          success: false,
          message: 'Case not found or error occurred',
          error: result.error,
          executionTime,
        });
      }
    } catch (scrapingError) {
      const executionTime = Date.now() - startTime;
      
      await query.update({
        status: 'error',
        errorMessage: scrapingError.message,
        executionTime,
      });

      throw scrapingError;
    }

  } catch (error) {
    console.error('Search error:', error);
    
    const executionTime = Date.now() - startTime;
    
    res.status(500).json({
      success: false,
      message: 'Internal server error occurred while searching',
      error: process.env.NODE_ENV === 'development' ? error.message : 'Please try again later',
      executionTime,
    });
  } finally {
    // Ensure scraper is closed
    await scraper.close();
  }
};

// Get case types (for dropdown)
const getCaseTypes = (req, res) => {
  const caseTypes = [
    { value: 'CRL.M.C.', label: 'Criminal Miscellaneous' },
    { value: 'CRL.A.', label: 'Criminal Appeal' },
    { value: 'CRL.REV.P.', label: 'Criminal Revision Petition' },
    { value: 'W.P.(C)', label: 'Writ Petition (Civil)' },
    { value: 'W.P.(CRL)', label: 'Writ Petition (Criminal)' },
    { value: 'FAO', label: 'First Appeal from Order' },
    { value: 'RFA', label: 'Regular First Appeal' },
    { value: 'CM', label: 'Civil Miscellaneous' },
    { value: 'CS(OS)', label: 'Civil Suit (Original Side)' },
    { value: 'CS(COMM)', label: 'Commercial Suit' },
    { value: 'ARB.P.', label: 'Arbitration Petition' },
    { value: 'MAT.APP.', label: 'Matrimonial Appeal' },
    { value: 'MAC.APP.', label: 'Motor Accident Claims Appeal' },
  ];

  res.json({
    success: true,
    message: 'Case types fetched successfully',
    data: caseTypes,
  });
};

// Get filing years (for dropdown)
const getFilingYears = (req, res) => {
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: currentYear - 2000 + 1 }, (_, i) => {
    const year = currentYear - i;
    return { value: year.toString(), label: year.toString() };
  });

  res.json({
    success: true,
    message: 'Filing years fetched successfully',
    data: years,
  });
};

const downloadPdf = async (req, res) => {
  const { queryId } = req.query;
  const query = await Query.findByPk(queryId);
  
  if (!query) {
    return res.status(404).json({
      success: false,
      message: 'Query not found',
    });
  }
  
  if (query.status !== 'success') {
    return res.status(400).json({
      success: false,
      message: 'Query has not been processed yet',
    });
  }
  
};

export {
  searchCase,
  getCaseTypes,
  searchValidation,
  getFilingYears,
  downloadPdf,
};  