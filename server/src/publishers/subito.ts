import puppeteer from 'puppeteer-core';
import type { CarData } from '../scraper.js';
import { findChrome } from '../browser.js';

export interface PublishResult {
  success: boolean;
  message: string;
  listingUrl?: string;
}

const SUBITO_INSERT_URL = 'https://www.subito.it/inserisci';

export async function publishToSubito(car: CarData): Promise<PublishResult> {
  let browser;

  try {
    const executablePath = findChrome();

    browser = await puppeteer.launch({
      headless: false,
      executablePath,
      defaultViewport: { width: 1280, height: 900 },
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-blink-features=AutomationControlled',
      ],
    });

    const page = await browser.newPage();

    // Set Italian locale
    await page.setExtraHTTPHeaders({ 'Accept-Language': 'it-IT,it;q=0.9' });

    // Navigate to Subito.it insertion page
    await page.goto(SUBITO_INSERT_URL, { waitUntil: 'networkidle2', timeout: 30000 });

    // Wait for user to log in if needed
    // The page will show login or the insertion form
    await page.waitForSelector('body', { timeout: 10000 });

    // Try to select "Veicoli" category
    try {
      // Look for category selection - Subito.it uses different selectors based on version
      const categorySelectors = [
        'a[href*="veicoli"]',
        'button:has-text("Veicoli")',
        '[data-category="veicoli"]',
        '.category-item:nth-child(2)',
      ];
      for (const sel of categorySelectors) {
        try {
          const el = await page.$(sel);
          if (el) {
            await el.click();
            await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 5000 }).catch(() => {});
            break;
          }
        } catch {
          continue;
        }
      }
    } catch {
      // Category selection may vary, continue anyway
    }

    // Try to select "Auto" subcategory
    try {
      const autoSelectors = [
        'a[href*="/auto"]',
        'button:has-text("Auto")',
        '[data-subcategory="auto"]',
      ];
      for (const sel of autoSelectors) {
        try {
          const el = await page.$(sel);
          if (el) {
            await el.click();
            await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 5000 }).catch(() => {});
            break;
          }
        } catch {
          continue;
        }
      }
    } catch {
      // Continue
    }

    // Build the listing title
    const title = car.title || `${car.brand} ${car.model}`.trim();

    // Try to fill in form fields
    const fieldMappings: Array<{
      selectors: string[];
      value: string;
      type: 'input' | 'select';
    }> = [
      {
        selectors: ['input[name="subject"]', 'input[name="title"]', '#subject', '#title'],
        value: title,
        type: 'input',
      },
      {
        selectors: ['textarea[name="body"]', 'textarea[name="description"]', '#body', '#description'],
        value: buildDescription(car),
        type: 'input',
      },
      {
        selectors: ['input[name="price"]', '#price', 'input[type="number"][name*="price"]'],
        value: car.price,
        type: 'input',
      },
    ];

    for (const field of fieldMappings) {
      if (!field.value) continue;

      for (const sel of field.selectors) {
        try {
          const el = await page.$(sel);
          if (el) {
            await el.click({ clickCount: 3 });
            await el.type(field.value, { delay: 30 });
            break;
          }
        } catch {
          continue;
        }
      }
    }

    // Keep browser open for user to review and complete
    return {
      success: true,
      message:
        'Browser aperto con i dati inseriti su Subito.it. ' +
        'Verifica i dati, aggiungi le foto se necessario, e completa la pubblicazione manualmente.',
    };
  } catch (err) {
    if (browser) {
      await browser.close().catch(() => {});
    }
    const message = err instanceof Error ? err.message : 'Errore sconosciuto';
    return {
      success: false,
      message: `Errore durante la pubblicazione su Subito.it: ${message}`,
    };
  }
}

function buildDescription(car: CarData): string {
  const parts: string[] = [];

  if (car.brand || car.model) {
    parts.push(`${car.brand} ${car.model}`.trim());
  }
  if (car.year) parts.push(`Anno: ${car.year}`);
  if (car.mileage) parts.push(`Chilometraggio: ${car.mileage} km`);
  if (car.fuelType) parts.push(`Carburante: ${car.fuelType}`);
  if (car.transmission) parts.push(`Cambio: ${car.transmission}`);
  if (car.power) parts.push(`Potenza: ${car.power} CV`);
  if (car.color) parts.push(`Colore: ${car.color}`);
  if (car.description) {
    parts.push('');
    parts.push(car.description);
  }

  return parts.join('\n');
}
