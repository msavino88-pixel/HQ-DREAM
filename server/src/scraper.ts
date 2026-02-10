import axios from 'axios';
import * as cheerio from 'cheerio';

export interface CarData {
  title: string;
  brand: string;
  model: string;
  price: string;
  year: string;
  mileage: string;
  fuelType: string;
  transmission: string;
  power: string;
  color: string;
  description: string;
  images: string[];
  location: string;
  sourceUrl: string;
}

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

function extractJsonLd($: cheerio.CheerioAPI): Partial<CarData> {
  const result: Partial<CarData> = {};

  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const raw = $(el).html();
      if (!raw) return;
      const data = JSON.parse(raw);
      const items = Array.isArray(data) ? data : [data];

      for (const item of items) {
        const type = (item['@type'] || '').toLowerCase();
        if (
          type === 'car' ||
          type === 'vehicle' ||
          type === 'product' ||
          type === 'auto'
        ) {
          result.title = item.name || item.headline || '';
          result.brand =
            typeof item.brand === 'string'
              ? item.brand
              : item.brand?.name || '';
          result.model = item.model || '';
          result.description = item.description || '';
          result.color = item.color || item.vehicleInteriorColor || '';

          if (item.offers) {
            const offer = Array.isArray(item.offers)
              ? item.offers[0]
              : item.offers;
            result.price = String(offer.price || offer.lowPrice || '');
          }

          if (item.mileageFromOdometer) {
            result.mileage = String(
              item.mileageFromOdometer.value ||
                item.mileageFromOdometer ||
                ''
            );
          }
          if (item.vehicleEngine) {
            result.power = item.vehicleEngine.enginePower || '';
          }
          result.fuelType = item.fuelType || '';
          result.transmission =
            item.vehicleTransmission || item.driveWheelConfiguration || '';
          result.year = String(
            item.productionDate ||
              item.vehicleModelDate ||
              item.dateVehicleFirstRegistered ||
              ''
          );

          if (item.image) {
            const imgs = Array.isArray(item.image)
              ? item.image
              : [item.image];
            result.images = imgs
              .map((img: string | { url?: string }) =>
                typeof img === 'string' ? img : img.url || ''
              )
              .filter(Boolean);
          }
        }
      }
    } catch {
      // skip invalid JSON-LD blocks
    }
  });

  return result;
}

function extractMetaTags($: cheerio.CheerioAPI): Partial<CarData> {
  const result: Partial<CarData> = {};

  const ogTitle =
    $('meta[property="og:title"]').attr('content') || '';
  const ogDesc =
    $('meta[property="og:description"]').attr('content') || '';
  const ogImage =
    $('meta[property="og:image"]').attr('content') || '';

  if (ogTitle) result.title = ogTitle;
  if (ogDesc) result.description = ogDesc;
  if (ogImage) result.images = [ogImage];

  // Collect all og:image tags
  const ogImages: string[] = [];
  $('meta[property="og:image"]').each((_, el) => {
    const content = $(el).attr('content');
    if (content) ogImages.push(content);
  });
  if (ogImages.length > 0) result.images = ogImages;

  return result;
}

function extractFromHtml($: cheerio.CheerioAPI): Partial<CarData> {
  const result: Partial<CarData> = {};

  // Title from h1 or title tag
  result.title =
    $('h1').first().text().trim() || $('title').text().trim() || '';

  // Price extraction - common patterns
  const priceSelectors = [
    '.price',
    '.prezzo',
    '.vehicle-price',
    '.car-price',
    '[class*="price"]',
    '[class*="prezzo"]',
    '[data-price]',
    '.amount',
    '.cost',
  ];
  for (const sel of priceSelectors) {
    const priceText = $(sel).first().text().trim();
    if (priceText) {
      const match = priceText.replace(/[.\s]/g, '').match(/(\d+)/);
      if (match) {
        result.price = match[1];
        break;
      }
    }
  }

  // Year extraction
  const yearPatterns = [
    /anno[:\s]*(\d{4})/i,
    /year[:\s]*(\d{4})/i,
    /immatricolazione[:\s]*(\d{4})/i,
    /(\d{4})\s*$/,
  ];
  const bodyText = $('body').text();
  for (const pattern of yearPatterns) {
    const match = bodyText.match(pattern);
    if (match) {
      const year = parseInt(match[1]);
      if (year >= 1990 && year <= new Date().getFullYear() + 1) {
        result.year = String(year);
        break;
      }
    }
  }

  // Mileage
  const kmPatterns = [
    /(\d[\d.]*)\s*km/i,
    /chilometraggio[:\s]*([\d.]+)/i,
    /mileage[:\s]*([\d.]+)/i,
  ];
  for (const pattern of kmPatterns) {
    const match = bodyText.match(pattern);
    if (match) {
      result.mileage = match[1].replace(/\./g, '');
      break;
    }
  }

  // Fuel type
  const fuelPatterns = [
    /carburante[:\s]*(benzina|diesel|gpl|metano|elettrica|ibrida)/i,
    /fuel[:\s]*(petrol|diesel|gasoline|electric|hybrid|lpg)/i,
    /alimentazione[:\s]*(benzina|diesel|gpl|metano|elettrica|ibrida)/i,
  ];
  for (const pattern of fuelPatterns) {
    const match = bodyText.match(pattern);
    if (match) {
      result.fuelType = match[1];
      break;
    }
  }

  // Transmission
  const transPatterns = [
    /cambio[:\s]*(manuale|automatico|sequenziale)/i,
    /transmission[:\s]*(manual|automatic|sequential)/i,
  ];
  for (const pattern of transPatterns) {
    const match = bodyText.match(pattern);
    if (match) {
      result.transmission = match[1];
      break;
    }
  }

  // Power
  const powerPatterns = [
    /(\d+)\s*cv/i,
    /(\d+)\s*hp/i,
    /(\d+)\s*kw/i,
    /potenza[:\s]*(\d+)/i,
  ];
  for (const pattern of powerPatterns) {
    const match = bodyText.match(pattern);
    if (match) {
      result.power = match[1];
      break;
    }
  }

  // Images from gallery or main image areas
  const images: string[] = [];
  const imgSelectors = [
    '.gallery img',
    '.carousel img',
    '.slider img',
    '.vehicle-images img',
    '.car-gallery img',
    '[class*="gallery"] img',
    '[class*="slider"] img',
    '[class*="carousel"] img',
    '.main-image img',
    'article img',
    '.detail img',
  ];
  for (const sel of imgSelectors) {
    $(sel).each((_, el) => {
      const src =
        $(el).attr('src') ||
        $(el).attr('data-src') ||
        $(el).attr('data-lazy-src') ||
        '';
      if (src && !src.includes('placeholder') && !src.includes('logo')) {
        images.push(src);
      }
    });
    if (images.length > 0) break;
  }

  // Fallback: any large image
  if (images.length === 0) {
    $('img').each((_, el) => {
      const src = $(el).attr('src') || $(el).attr('data-src') || '';
      const width = parseInt($(el).attr('width') || '0');
      if (src && width >= 300 && !src.includes('logo')) {
        images.push(src);
      }
    });
  }
  if (images.length > 0) result.images = images;

  // Description
  const descSelectors = [
    '.description',
    '.descrizione',
    '.vehicle-description',
    '[class*="description"]',
    '[class*="descrizione"]',
    '.detail-text',
    'article p',
  ];
  for (const sel of descSelectors) {
    const text = $(sel).first().text().trim();
    if (text && text.length > 20) {
      result.description = text;
      break;
    }
  }

  // Location
  const locationSelectors = [
    '.location',
    '.localita',
    '[class*="location"]',
    '[class*="city"]',
    '.address',
  ];
  for (const sel of locationSelectors) {
    const text = $(sel).first().text().trim();
    if (text) {
      result.location = text;
      break;
    }
  }

  // Try to extract brand/model from title
  if (result.title) {
    const commonBrands = [
      'Fiat', 'Alfa Romeo', 'Lancia', 'Maserati', 'Ferrari', 'Lamborghini',
      'Abarth', 'Volkswagen', 'VW', 'Audi', 'BMW', 'Mercedes', 'Mercedes-Benz',
      'Opel', 'Ford', 'Renault', 'Peugeot', 'Citroen', 'Citroën', 'Toyota',
      'Honda', 'Nissan', 'Hyundai', 'Kia', 'Suzuki', 'Mazda', 'Volvo',
      'Jeep', 'Land Rover', 'Mini', 'Smart', 'Dacia', 'Seat', 'Skoda',
      'Porsche', 'Tesla', 'Cupra', 'DS', 'MG', 'BYD',
    ];
    for (const brand of commonBrands) {
      if (result.title.toLowerCase().includes(brand.toLowerCase())) {
        result.brand = brand;
        // Try to extract model after brand
        const idx = result.title.toLowerCase().indexOf(brand.toLowerCase());
        const afterBrand = result.title.substring(idx + brand.length).trim();
        const modelMatch = afterBrand.match(/^([A-Za-z0-9\s-]+)/);
        if (modelMatch) {
          result.model = modelMatch[1].trim();
        }
        break;
      }
    }
  }

  return result;
}

function resolveUrl(base: string, relative: string): string {
  try {
    return new URL(relative, base).href;
  } catch {
    return relative;
  }
}

export async function scrapeCarPage(url: string): Promise<CarData> {
  const response = await axios.get(url, {
    headers: {
      'User-Agent': USER_AGENT,
      Accept:
        'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'it-IT,it;q=0.9,en;q=0.8',
    },
    timeout: 15000,
    maxRedirects: 5,
  });

  const $ = cheerio.load(response.data);

  const jsonLdData = extractJsonLd($);
  const metaData = extractMetaTags($);
  const htmlData = extractFromHtml($);

  // Merge: JSON-LD takes priority, then meta, then HTML
  const merged: CarData = {
    title: jsonLdData.title || metaData.title || htmlData.title || '',
    brand: jsonLdData.brand || htmlData.brand || '',
    model: jsonLdData.model || htmlData.model || '',
    price: jsonLdData.price || htmlData.price || '',
    year: jsonLdData.year || htmlData.year || '',
    mileage: jsonLdData.mileage || htmlData.mileage || '',
    fuelType: jsonLdData.fuelType || htmlData.fuelType || '',
    transmission: jsonLdData.transmission || htmlData.transmission || '',
    power: jsonLdData.power || htmlData.power || '',
    color: jsonLdData.color || htmlData.color || '',
    description:
      jsonLdData.description || metaData.description || htmlData.description || '',
    images: (
      jsonLdData.images ||
      metaData.images ||
      htmlData.images ||
      []
    ).map((img) => resolveUrl(url, img)),
    location: jsonLdData.location || htmlData.location || '',
    sourceUrl: url,
  };

  return merged;
}
