import { loadCatalogCards } from './lab-catalog.js';

// Statik katalog bağlayıcısı: public/lab altındaki bağımsız sayfalar
// (datalab-gallery.html) bu bundle ile lab.html'e bağımlılık olmadan
// aynı katalog modülünü ve durum dilini kullanır.

function init() {
  document.querySelectorAll('[data-lab-catalog]').forEach(host => {
    loadCatalogCards(host);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
