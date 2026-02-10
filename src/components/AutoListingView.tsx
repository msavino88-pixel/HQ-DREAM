import React, { useState } from 'react';
import { CarListing } from '../types';

type PublishStatus = 'idle' | 'loading' | 'success' | 'error';

interface PlatformStatus {
  status: PublishStatus;
  message: string;
}

const AutoListingView: React.FC = () => {
  const [url, setUrl] = useState('');
  const [scraping, setScraping] = useState(false);
  const [scrapeError, setScrapeError] = useState('');
  const [car, setCar] = useState<CarListing | null>(null);
  const [editingCar, setEditingCar] = useState<CarListing | null>(null);
  const [subitoStatus, setSubitoStatus] = useState<PlatformStatus>({
    status: 'idle',
    message: '',
  });
  const [facebookStatus, setFacebookStatus] = useState<PlatformStatus>({
    status: 'idle',
    message: '',
  });
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleScrape = async () => {
    if (!url.trim()) return;

    setScraping(true);
    setScrapeError('');
    setCar(null);
    setEditingCar(null);
    setSubitoStatus({ status: 'idle', message: '' });
    setFacebookStatus({ status: 'idle', message: '' });

    try {
      const response = await fetch('/api/scrape', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Errore durante lo scraping');
      }

      setCar(result.data);
      setEditingCar(result.data);
    } catch (err) {
      setScrapeError(
        err instanceof Error ? err.message : 'Errore di connessione al server'
      );
    } finally {
      setScraping(false);
    }
  };

  const handleFieldChange = (field: keyof CarListing, value: string) => {
    if (!editingCar) return;
    setEditingCar({ ...editingCar, [field]: value });
  };

  const handlePublishSubito = async () => {
    if (!editingCar) return;
    setSubitoStatus({ status: 'loading', message: 'Apertura browser...' });

    try {
      const response = await fetch('/api/publish/subito', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ carData: editingCar }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Errore pubblicazione');
      }

      setSubitoStatus({
        status: result.success ? 'success' : 'error',
        message: result.message,
      });
    } catch (err) {
      setSubitoStatus({
        status: 'error',
        message:
          err instanceof Error ? err.message : 'Errore di connessione',
      });
    }
  };

  const handlePublishFacebook = async () => {
    if (!editingCar) return;
    setFacebookStatus({ status: 'loading', message: 'Apertura browser...' });

    try {
      const response = await fetch('/api/publish/facebook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ carData: editingCar }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Errore pubblicazione');
      }

      setFacebookStatus({
        status: result.success ? 'success' : 'error',
        message: result.message,
      });
    } catch (err) {
      setFacebookStatus({
        status: 'error',
        message:
          err instanceof Error ? err.message : 'Errore di connessione',
      });
    }
  };

  const copyToClipboard = async (text: string, fieldName: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(fieldName);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Fallback
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedField(fieldName);
      setTimeout(() => setCopiedField(null), 2000);
    }
  };

  const copyAllData = () => {
    if (!editingCar) return;
    const text = [
      editingCar.title,
      '',
      editingCar.price ? `Prezzo: €${editingCar.price}` : '',
      editingCar.year ? `Anno: ${editingCar.year}` : '',
      editingCar.mileage ? `Km: ${editingCar.mileage}` : '',
      editingCar.fuelType ? `Carburante: ${editingCar.fuelType}` : '',
      editingCar.transmission ? `Cambio: ${editingCar.transmission}` : '',
      editingCar.power ? `Potenza: ${editingCar.power} CV` : '',
      editingCar.color ? `Colore: ${editingCar.color}` : '',
      editingCar.location ? `Località: ${editingCar.location}` : '',
      '',
      editingCar.description,
    ]
      .filter(Boolean)
      .join('\n');

    copyToClipboard(text, 'all');
  };

  return (
    <div className="auto-listing-view">
      <div className="view-header">
        <h1>Auto Listing</h1>
        <p className="view-subtitle">
          Inserisci l'URL di un annuncio auto per estrarre i dati e pubblicarli
          automaticamente
        </p>
      </div>

      {/* URL Input Section */}
      <div className="al-scrape-section">
        <div className="al-url-input-group">
          <input
            type="url"
            className="al-url-input"
            placeholder="https://www.concessionaria.it/auto/fiat-500..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleScrape()}
            disabled={scraping}
          />
          <button
            className="al-scrape-button"
            onClick={handleScrape}
            disabled={scraping || !url.trim()}
          >
            {scraping ? (
              <span className="al-spinner" />
            ) : (
              'Analizza'
            )}
          </button>
        </div>

        {scrapeError && (
          <div className="al-error-message">{scrapeError}</div>
        )}
      </div>

      {/* Car Data Display */}
      {editingCar && (
        <>
          {/* Image Gallery */}
          {editingCar.images.length > 0 && (
            <div className="al-gallery">
              <div className="al-gallery-scroll">
                {editingCar.images.map((img, i) => (
                  <img
                    key={i}
                    src={img}
                    alt={`${editingCar.title} - foto ${i + 1}`}
                    className="al-gallery-image"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Editable Form */}
          <div className="al-form-section">
            <div className="al-form-header">
              <h2>Dati Veicolo</h2>
              <button className="al-copy-all-button" onClick={copyAllData}>
                {copiedField === 'all' ? 'Copiato!' : 'Copia Tutto'}
              </button>
            </div>

            <div className="al-form-grid">
              <div className="al-field al-field-full">
                <label>Titolo</label>
                <input
                  type="text"
                  value={editingCar.title}
                  onChange={(e) => handleFieldChange('title', e.target.value)}
                />
              </div>

              <div className="al-field">
                <label>Marca</label>
                <input
                  type="text"
                  value={editingCar.brand}
                  onChange={(e) => handleFieldChange('brand', e.target.value)}
                />
              </div>

              <div className="al-field">
                <label>Modello</label>
                <input
                  type="text"
                  value={editingCar.model}
                  onChange={(e) => handleFieldChange('model', e.target.value)}
                />
              </div>

              <div className="al-field">
                <label>Prezzo (€)</label>
                <input
                  type="text"
                  value={editingCar.price}
                  onChange={(e) => handleFieldChange('price', e.target.value)}
                />
              </div>

              <div className="al-field">
                <label>Anno</label>
                <input
                  type="text"
                  value={editingCar.year}
                  onChange={(e) => handleFieldChange('year', e.target.value)}
                />
              </div>

              <div className="al-field">
                <label>Chilometraggio (km)</label>
                <input
                  type="text"
                  value={editingCar.mileage}
                  onChange={(e) =>
                    handleFieldChange('mileage', e.target.value)
                  }
                />
              </div>

              <div className="al-field">
                <label>Carburante</label>
                <select
                  value={editingCar.fuelType}
                  onChange={(e) =>
                    handleFieldChange('fuelType', e.target.value)
                  }
                >
                  <option value="">-- Seleziona --</option>
                  <option value="Benzina">Benzina</option>
                  <option value="Diesel">Diesel</option>
                  <option value="GPL">GPL</option>
                  <option value="Metano">Metano</option>
                  <option value="Elettrica">Elettrica</option>
                  <option value="Ibrida">Ibrida</option>
                  <option value="Ibrida Plug-in">Ibrida Plug-in</option>
                </select>
              </div>

              <div className="al-field">
                <label>Cambio</label>
                <select
                  value={editingCar.transmission}
                  onChange={(e) =>
                    handleFieldChange('transmission', e.target.value)
                  }
                >
                  <option value="">-- Seleziona --</option>
                  <option value="Manuale">Manuale</option>
                  <option value="Automatico">Automatico</option>
                  <option value="Sequenziale">Sequenziale</option>
                </select>
              </div>

              <div className="al-field">
                <label>Potenza (CV)</label>
                <input
                  type="text"
                  value={editingCar.power}
                  onChange={(e) => handleFieldChange('power', e.target.value)}
                />
              </div>

              <div className="al-field">
                <label>Colore</label>
                <input
                  type="text"
                  value={editingCar.color}
                  onChange={(e) => handleFieldChange('color', e.target.value)}
                />
              </div>

              <div className="al-field">
                <label>Località</label>
                <input
                  type="text"
                  value={editingCar.location}
                  onChange={(e) =>
                    handleFieldChange('location', e.target.value)
                  }
                />
              </div>

              <div className="al-field al-field-full">
                <label>Descrizione</label>
                <textarea
                  value={editingCar.description}
                  onChange={(e) =>
                    handleFieldChange('description', e.target.value)
                  }
                  rows={5}
                />
              </div>

              {editingCar.sourceUrl && (
                <div className="al-field al-field-full">
                  <label>URL Sorgente</label>
                  <a
                    href={editingCar.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="al-source-link"
                  >
                    {editingCar.sourceUrl}
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Publish Actions */}
          <div className="al-publish-section">
            <h2>Pubblica Annuncio</h2>
            <p className="al-publish-info">
              Clicca per aprire automaticamente il sito e compilare i campi
              dell'annuncio. Dovrai essere loggato sul sito per completare la
              pubblicazione.
            </p>

            <div className="al-publish-buttons">
              {/* Subito.it */}
              <div className="al-publish-card">
                <div className="al-publish-card-header">
                  <div className="al-platform-name al-subito">Subito.it</div>
                  {subitoStatus.status !== 'idle' && (
                    <span
                      className={`al-status-badge al-status-${subitoStatus.status}`}
                    >
                      {subitoStatus.status === 'loading'
                        ? 'In corso...'
                        : subitoStatus.status === 'success'
                          ? 'Fatto'
                          : 'Errore'}
                    </span>
                  )}
                </div>
                {subitoStatus.message && (
                  <p className="al-status-message">{subitoStatus.message}</p>
                )}
                <button
                  className="al-publish-button al-publish-subito"
                  onClick={handlePublishSubito}
                  disabled={subitoStatus.status === 'loading'}
                >
                  {subitoStatus.status === 'loading' ? (
                    <span className="al-spinner" />
                  ) : (
                    'Pubblica su Subito.it'
                  )}
                </button>
              </div>

              {/* Facebook Marketplace */}
              <div className="al-publish-card">
                <div className="al-publish-card-header">
                  <div className="al-platform-name al-facebook">
                    Facebook Marketplace
                  </div>
                  {facebookStatus.status !== 'idle' && (
                    <span
                      className={`al-status-badge al-status-${facebookStatus.status}`}
                    >
                      {facebookStatus.status === 'loading'
                        ? 'In corso...'
                        : facebookStatus.status === 'success'
                          ? 'Fatto'
                          : 'Errore'}
                    </span>
                  )}
                </div>
                {facebookStatus.message && (
                  <p className="al-status-message">
                    {facebookStatus.message}
                  </p>
                )}
                <button
                  className="al-publish-button al-publish-facebook"
                  onClick={handlePublishFacebook}
                  disabled={facebookStatus.status === 'loading'}
                >
                  {facebookStatus.status === 'loading' ? (
                    <span className="al-spinner" />
                  ) : (
                    'Pubblica su Facebook Marketplace'
                  )}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Empty state */}
      {!car && !scraping && !scrapeError && (
        <div className="al-empty-state">
          <div className="al-empty-icon">&#128663;</div>
          <h3>Inserisci l'URL di un annuncio auto</h3>
          <p>
            Incolla il link della pagina di una concessionaria per estrarre
            automaticamente tutti i dati del veicolo e pubblicarli sui
            marketplace.
          </p>
          <div className="al-features-list">
            <div className="al-feature-item">
              <span className="al-feature-step">1</span>
              <span>Incolla l'URL della pagina auto</span>
            </div>
            <div className="al-feature-item">
              <span className="al-feature-step">2</span>
              <span>Verifica e modifica i dati estratti</span>
            </div>
            <div className="al-feature-item">
              <span className="al-feature-step">3</span>
              <span>Pubblica con un clic su Subito.it e Facebook</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AutoListingView;
