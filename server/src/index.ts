import express from 'express';
import cors from 'cors';
import { scrapeCarPage } from './scraper.js';
import { publishToSubito } from './publishers/subito.js';
import { publishToFacebook } from './publishers/facebook.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Scrape car data from URL
app.post('/api/scrape', async (req, res) => {
  const { url } = req.body;

  if (!url || typeof url !== 'string') {
    res.status(400).json({ error: 'URL richiesto' });
    return;
  }

  try {
    new URL(url);
  } catch {
    res.status(400).json({ error: 'URL non valido' });
    return;
  }

  try {
    const carData = await scrapeCarPage(url);
    res.json({ success: true, data: carData });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Errore durante lo scraping';
    console.error('Scrape error:', message);
    res.status(500).json({ error: message });
  }
});

// Publish to Subito.it
app.post('/api/publish/subito', async (req, res) => {
  const { carData } = req.body;

  if (!carData) {
    res.status(400).json({ error: 'Dati auto richiesti' });
    return;
  }

  try {
    const result = await publishToSubito(carData);
    res.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Errore pubblicazione Subito.it';
    console.error('Subito publish error:', message);
    res.status(500).json({ error: message });
  }
});

// Publish to Facebook Marketplace
app.post('/api/publish/facebook', async (req, res) => {
  const { carData } = req.body;

  if (!carData) {
    res.status(400).json({ error: 'Dati auto richiesti' });
    return;
  }

  try {
    const result = await publishToFacebook(carData);
    res.json(result);
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Errore pubblicazione Facebook Marketplace';
    console.error('Facebook publish error:', message);
    res.status(500).json({ error: message });
  }
});

app.listen(PORT, () => {
  console.log(`Server in ascolto su http://localhost:${PORT}`);
});
