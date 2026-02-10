import puppeteer from 'puppeteer-core';
import type { CarData } from '../scraper.js';
import { findChrome } from '../browser.js';

export interface PublishResult {
  success: boolean;
  message: string;
  listingUrl?: string;
}

const FB_MARKETPLACE_VEHICLE_URL =
  'https://www.facebook.com/marketplace/create/vehicle';

export async function publishToFacebook(car: CarData): Promise<PublishResult> {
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

    await page.setExtraHTTPHeaders({ 'Accept-Language': 'it-IT,it;q=0.9' });

    // Navigate to Facebook Marketplace vehicle creation page
    await page.goto(FB_MARKETPLACE_VEHICLE_URL, {
      waitUntil: 'networkidle2',
      timeout: 30000,
    });

    // Wait for page to settle (user may need to log in)
    await new Promise((r) => setTimeout(r, 3000));

    // Build listing title
    const title = car.title || `${car.brand} ${car.model}`.trim();

    // Try to fill in common form fields
    // Facebook Marketplace form fields vary, but common ones include:

    // Price field
    if (car.price) {
      try {
        const priceSelectors = [
          'input[name="price"]',
          'label[aria-label*="Prezzo"] input',
          'label[aria-label*="Price"] input',
          'input[placeholder*="Prezzo"]',
          'input[placeholder*="Price"]',
        ];
        for (const sel of priceSelectors) {
          const el = await page.$(sel);
          if (el) {
            await el.click({ clickCount: 3 });
            await el.type(car.price, { delay: 30 });
            break;
          }
        }
      } catch {
        // Continue
      }
    }

    // Year
    if (car.year) {
      try {
        const yearSelectors = [
          'label[aria-label*="Anno"] input',
          'label[aria-label*="Year"] input',
          'input[name="year"]',
          'input[placeholder*="Anno"]',
          'input[placeholder*="Year"]',
        ];
        for (const sel of yearSelectors) {
          const el = await page.$(sel);
          if (el) {
            await el.click({ clickCount: 3 });
            await el.type(car.year, { delay: 30 });
            break;
          }
        }
      } catch {
        // Continue
      }
    }

    // Mileage
    if (car.mileage) {
      try {
        const mileageSelectors = [
          'label[aria-label*="Chilometraggio"] input',
          'label[aria-label*="Mileage"] input',
          'input[name="mileage"]',
          'input[placeholder*="Chilometraggio"]',
          'input[placeholder*="Mileage"]',
        ];
        for (const sel of mileageSelectors) {
          const el = await page.$(sel);
          if (el) {
            await el.click({ clickCount: 3 });
            await el.type(car.mileage, { delay: 30 });
            break;
          }
        }
      } catch {
        // Continue
      }
    }

    // Description
    const description = buildDescription(car);
    if (description) {
      try {
        const descSelectors = [
          'textarea[name="description"]',
          'label[aria-label*="Descrizione"] textarea',
          'label[aria-label*="Description"] textarea',
          'textarea[placeholder*="Descrizione"]',
          'textarea[placeholder*="Description"]',
          'textarea[placeholder*="Descrivi"]',
        ];
        for (const sel of descSelectors) {
          const el = await page.$(sel);
          if (el) {
            await el.click();
            await el.type(description, { delay: 10 });
            break;
          }
        }
      } catch {
        // Continue
      }
    }

    // Title / Vehicle make + model
    if (title) {
      try {
        // Facebook often has separate brand and model fields
        if (car.brand) {
          const brandSelectors = [
            'label[aria-label*="Marca"] input',
            'label[aria-label*="Make"] input',
            'input[name="make"]',
          ];
          for (const sel of brandSelectors) {
            const el = await page.$(sel);
            if (el) {
              await el.click({ clickCount: 3 });
              await el.type(car.brand, { delay: 50 });
              // Wait for autocomplete dropdown
              await new Promise((r) => setTimeout(r, 1000));
              await page.keyboard.press('Enter');
              break;
            }
          }
        }

        if (car.model) {
          const modelSelectors = [
            'label[aria-label*="Modello"] input',
            'label[aria-label*="Model"] input',
            'input[name="model"]',
          ];
          for (const sel of modelSelectors) {
            const el = await page.$(sel);
            if (el) {
              await el.click({ clickCount: 3 });
              await el.type(car.model, { delay: 50 });
              await new Promise((r) => setTimeout(r, 1000));
              await page.keyboard.press('Enter');
              break;
            }
          }
        }
      } catch {
        // Continue
      }
    }

    // Keep browser open for user to complete the listing
    return {
      success: true,
      message:
        'Browser aperto con i dati inseriti su Facebook Marketplace. ' +
        'Verifica i dati, aggiungi le foto se necessario, e completa la pubblicazione manualmente.',
    };
  } catch (err) {
    if (browser) {
      await browser.close().catch(() => {});
    }
    const message = err instanceof Error ? err.message : 'Errore sconosciuto';
    return {
      success: false,
      message: `Errore durante la pubblicazione su Facebook Marketplace: ${message}`,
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
