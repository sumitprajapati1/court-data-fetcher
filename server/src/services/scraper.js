import puppeteer from 'puppeteer';
import * as cheerio from 'cheerio';

class CourtScraper {
  constructor() {
    this.browser = null;
    this.page = null;
    this.baseUrl = 'https://delhihighcourt.nic.in';
  }

  async initialize() {
    this.browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-default-apps',
      ],
    });
    
    this.page = await this.browser.newPage();
    
    // Set user agent to mimic real browser
    await this.page.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36'
    );
    
    // Set viewport
    await this.page.setViewport({ width: 1366, height: 768 });
    
    // Set additional headers
    await this.page.setExtraHTTPHeaders({
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
    });
  }

  async searchCase(caseType, caseNumber, filingYear) {
    try {
      if (!this.browser) {
        await this.initialize();
      }

      console.log(`Searching for case: ${caseType} ${caseNumber}/${filingYear}`);
      
      // Navigate to case status page
      const searchUrl = `${this.baseUrl}/case-status`;
      await this.page.goto(searchUrl, { 
        waitUntil: 'networkidle2',
        timeout: 30000 
      });

      // Check for CAPTCHA
      const hasCaptcha = await this.checkForCaptcha();
      if (hasCaptcha) {
        console.log('CAPTCHA detected - implementing bypass strategy');
        await this.handleCaptcha();
      }

      // Fill in the search form
      await this.fillSearchForm(caseType, caseNumber, filingYear);
      
      // Submit and wait for results
      await this.submitSearch();
      
      // Parse the results
      const caseData = await this.parseResults();
      
      return {
        success: true,
        data: caseData,
      };

    } catch (error) {
      console.error('Scraping error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  async checkForCaptcha() {
    try {
      const captchaSelectors = [
        'img[src*="captcha"]',
        'img[alt*="captcha"]',
        '#captcha',
        '.captcha',
        'input[name*="captcha"]',
      ];

      for (const selector of captchaSelectors) {
        const element = await this.page.$(selector);
        if (element) {
          return true;
        }
      }
      return false;
    } catch (error) {
      console.log('Error checking for CAPTCHA:', error);
      return false;
    }
  }

  async handleCaptcha() {
    // Strategy 1: Wait and retry
    console.log('Waiting for CAPTCHA to potentially clear...');
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Strategy 2: Refresh page (sometimes helps)
    await this.page.reload({ waitUntil: 'networkidle2' });
    
    // Strategy 3: Try different approach - direct URL access
    // This could be enhanced with OCR or manual intervention
  }

  async fillSearchForm(caseType, caseNumber, filingYear) {
    try {
      // Common selectors for eCourts system
      const selectors = {
        caseType: [
          'select[name="case_type"]',
          'select[name="caseType"]',
          '#case_type',
          '#caseType',
        ],
        caseNumber: [
          'input[name="case_number"]',
          'input[name="caseNumber"]',
          '#case_number',
          '#caseNumber',
        ],
        filingYear: [
          'select[name="filing_year"]',
          'select[name="filingYear"]',
          '#filing_year',
          '#filingYear',
        ],
      };

      // Fill case type
      for (const selector of selectors.caseType) {
        try {
          await this.page.waitForSelector(selector, { timeout: 5000 });
          await this.page.select(selector, caseType);
          break;
        } catch (e) {
          continue;
        }
      }

      // Fill case number
      for (const selector of selectors.caseNumber) {
        try {
          await this.page.waitForSelector(selector, { timeout: 5000 });
          await this.page.type(selector, caseNumber);
          break;
        } catch (e) {
          continue;
        }
      }

      // Fill filing year
      for (const selector of selectors.filingYear) {
        try {
          await this.page.waitForSelector(selector, { timeout: 5000 });
          await this.page.select(selector, filingYear);
          break;
        } catch (e) {
          continue;
        }
      }

      console.log('Form filled successfully');
    } catch (error) {
      throw new Error(`Failed to fill search form: ${error.message}`);
    }
  }

  async submitSearch() {
    try {
      const submitSelectors = [
        'input[type="submit"]',
        'button[type="submit"]',
        'input[value*="Search"]',
        'button:contains("Search")',
        '.btn-search',
        '#search-btn',
      ];

      for (const selector of submitSelectors) {
        try {
          const button = await this.page.$(selector);
          if (button) {
            await button.click();
            break;
          }
        } catch (e) {
          continue;
        }
      }

      // Wait for results to load
      await new Promise(resolve => setTimeout(resolve, 3000));
      await this.page.waitForFunction(
        () => document.readyState === 'complete',
        { timeout: 10000 }
      );

    } catch (error) {
      throw new Error(`Failed to submit search: ${error.message}`);
    }
  }

  async parseResults() {
    try {
      const content = await this.page.content();
      const $ = cheerio.load(content);
      
      // Debug: Save the HTML content to see what we're working with
      console.log('Page title:', $('title').text());
      console.log('Page URL:', await this.page.url());
      
      // Save HTML content for debugging
      const fs = await import('fs');
      fs.writeFileSync('debug-page.html', content);
      console.log('HTML content saved to debug-page.html');
      
      // Also save the text content
      fs.writeFileSync('debug-page-text.txt', $('body').text());
      console.log('Text content saved to debug-page-text.txt');
      
      // Look for case information in the actual Delhi High Court format
      const caseData = {
        parties: this.extractPartiesDelhi($),
        filingDate: this.extractFilingDateDelhi($),
        nextHearingDate: this.extractNextHearingDateDelhi($),
        status: this.extractStatusDelhi($),
        orders: this.extractOrdersDelhi($),
        lastModified: new Date().toISOString(),
      };

      console.log('Parsed case data:', caseData);
      return caseData;

    } catch (error) {
      throw new Error(`Failed to parse results: ${error.message}`);
    }
  }

  extractPartiesDelhi($) {
    const parties = {
      petitioner: '',
      respondent: '',
    };

    // Delhi High Court specific patterns based on your example
    const text = $('body').text();
    
    // Look for petitioner pattern: "..... Petitioner"
    const petitionerMatch = text.match(/([^.]*?)\s*\.\.\.\.\s*Petitioner/);
    if (petitionerMatch) {
      parties.petitioner = petitionerMatch[1].trim();
    }
    
    // Look for respondent pattern: "..... Respondents"
    const respondentMatch = text.match(/([^.]*?)\s*\.\.\.\.\s*Respondents?/);
    if (respondentMatch) {
      parties.respondent = respondentMatch[1].trim();
    }
    
    // Also try to find "versus" pattern
    if (!parties.petitioner || !parties.respondent) {
      const versusMatch = text.match(/([^v]*?)\s*versus\s*([^.]*?)(?:\.\.\.\.|$)/);
      if (versusMatch) {
        if (!parties.petitioner) parties.petitioner = versusMatch[1].trim();
        if (!parties.respondent) parties.respondent = versusMatch[2].trim();
      }
    }

    return parties;
  }

  extractParties($) {
    const parties = {
      petitioner: '',
      respondent: '',
    };

    // Look for common patterns in party names
    const partySelectors = [
      '.party-name',
      '.petitioner',
      '.respondent',
      'td:contains("Petitioner")',
      'td:contains("Respondent")',
    ];

    partySelectors.forEach(selector => {
      $(selector).each((i, el) => {
        const text = $(el).text().trim();
        if (text.toLowerCase().includes('petitioner')) {
          parties.petitioner = text.replace(/petitioner:?/i, '').trim();
        } else if (text.toLowerCase().includes('respondent')) {
          parties.respondent = text.replace(/respondent:?/i, '').trim();
        }
      });
    });

    return parties;
  }

  extractFilingDateDelhi($) {
    const text = $('body').text();
    
    // Look for filing date patterns in Delhi High Court format
    const datePatterns = [
      /filing\s+date[:\s]*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i,
      /date\s+of\s+filing[:\s]*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i,
      /filed\s+on[:\s]*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i,
    ];
    
    for (const pattern of datePatterns) {
      const match = text.match(pattern);
      if (match) {
        return match[1];
      }
    }
    
    return null;
  }

  extractFilingDate($) {
    const dateSelectors = [
      'td:contains("Filing Date")',
      'td:contains("Date of Filing")',
      '.filing-date',
    ];

    for (const selector of dateSelectors) {
      const element = $(selector);
      if (element.length) {
        const nextTd = element.next('td');
        if (nextTd.length) {
          return nextTd.text().trim();
        }
      }
    }
    return null;
  }

  extractNextHearingDateDelhi($) {
    const text = $('body').text();
    
    // Look for next hearing date patterns in Delhi High Court format
    const datePatterns = [
      /next\s+hearing[:\s]*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i,
      /next\s+date[:\s]*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i,
      /hearing\s+date[:\s]*(\d{1,2}[\/\-\.]\d{1,2}[\/\-\.]\d{2,4})/i,
    ];
    
    for (const pattern of datePatterns) {
      const match = text.match(pattern);
      if (match) {
        return match[1];
      }
    }
    
    return null;
  }

  extractNextHearingDate($) {
    const dateSelectors = [
      'td:contains("Next Hearing")',
      'td:contains("Next Date")',
      '.next-hearing',
    ];

    for (const selector of dateSelectors) {
      const element = $(selector);
      if (element.length) {
        const nextTd = element.next('td');
        if (nextTd.length) {
          return nextTd.text().trim();
        }
      }
    }
    return null;
  }

  extractStatusDelhi($) {
    const text = $('body').text();
    
    // Look for status patterns in Delhi High Court format
    const statusPatterns = [
      /status[:\s]*([^.\n]*?)(?:\.|$)/i,
      /case\s+status[:\s]*([^.\n]*?)(?:\.|$)/i,
    ];
    
    for (const pattern of statusPatterns) {
      const match = text.match(pattern);
      if (match) {
        const status = match[1].trim();
        if (status && status !== '') {
          return status;
        }
      }
    }
    
    // If no specific status found, try to infer from context
    if (text.includes('disposed') || text.includes('disposal')) {
      return 'Disposed';
    } else if (text.includes('pending')) {
      return 'Pending';
    }
    
    return 'Unknown';
  }

  extractStatus($) {
    const statusSelectors = [
      'td:contains("Status")',
      '.case-status',
      '.status',
    ];

    for (const selector of statusSelectors) {
      const element = $(selector);
      if (element.length) {
        const nextTd = element.next('td');
        if (nextTd.length) {
          return nextTd.text().trim();
        }
      }
    }
    return 'Unknown';
  }

  extractOrdersDelhi($) {
    const orders = [];
    
    // Look for PDF links and order information in Delhi High Court format
    $('a[href*=".pdf"], a:contains("Order"), a:contains("Judgment")').each((i, el) => {
      const link = $(el);
      const href = link.attr('href');
      const text = link.text().trim();
      
      if (href && text) {
        orders.push({
          title: text,
          url: href.startsWith('http') ? href : `${this.baseUrl}${href}`,
          date: this.extractDateFromText(text),
        });
      }
    });

    // Also look for order information in text
    const text = $('body').text();
    const orderMatches = text.match(/order[:\s]*([^.\n]*?)(?:\.|$)/gi);
    if (orderMatches) {
      orderMatches.forEach(match => {
        const orderText = match.replace(/order[:\s]*/i, '').trim();
        if (orderText && !orders.some(o => o.title.includes(orderText))) {
          orders.push({
            title: `Order: ${orderText}`,
            url: null,
            date: this.extractDateFromText(orderText),
          });
        }
      });
    }

    return orders;
  }

  extractOrders($) {
    const orders = [];
    
    // Look for PDF links and order information
    $('a[href*=".pdf"], a:contains("Order"), a:contains("Judgment")').each((i, el) => {
      const link = $(el);
      const href = link.attr('href');
      const text = link.text().trim();
      
      if (href && text) {
        orders.push({
          title: text,
          url: href.startsWith('http') ? href : `${this.baseUrl}${href}`,
          date: this.extractDateFromText(text),
        });
      }
    });

    return orders;
  }

  extractDateFromText(text) {
    const datePattern = /(\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4})/;
    const match = text.match(datePattern);
    return match ? match[1] : null;
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.page = null;
    }
  }
}

export default CourtScraper;