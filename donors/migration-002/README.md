# Portable Donor Package — Migration 002

PR #108 (Migration 002) çalışmasındaki dört kazanımın **bağımsız donör** olarak
telefon adayı (`review/dot-mobile-ui`) dalına taşınabilir küçük paketi.

PR #108 üzerinde hiçbir push veya merge yapılmadı; dosyalar salt-okunur
kopyalandı, canlıya çıkış ve deployment yapılmadı.

## Donörler

| ID | Donör | Dosya | Kaynak (PR #108) |
|----|-------|-------|------------------|
| D1 | Dinamik manifest | `dynamic-manifest/build-lab-manifest.mjs` | `scripts/build-lab-manifest.mjs` (d4fe5ff) |
| D2 | Ortak durum sistemi (`hpa.status.v1`) | `status-system/status-system.js` + `status-system/status.css` | `src/js/status-system.js`, `src/css/status.css` (d4fe5ff / 33f1cc1) |
| D3 | Idempotent mount adaptörü | `viz-mount/viz-mount.js` | `src/js/viz-mount.js` (d4fe5ff) |
| D4 | Katalog filtreleme (yayın kapısı) | `catalog-filter/catalog-filter.js` | `scripts/lib/publication-gate.mjs` (7f0f921) |

Donörler birbirinden bağımsız kabul edilebilir; tek paket içi bağımlılık
D3 → D2'dir (mount adaptörü durum sistemini kullanır). D1 ve D4 hiçbir
paket içi bağımlılığa sahip değildir.

## Bileşen başına kayıt

Her donör için bağımlılık, import, kapsamlı CSS, veri sözleşmesi, test ve
kaynak blob SHA kaydı [RECORDS.json](./RECORDS.json) içindedir. Artefakt
bütünlüğü [SHA256SUMS](./SHA256SUMS) dosyasındadır.

## Veri sözleşmeleri

- `payload/status-payload.schema.json` — hpa.status.v1 (loading / ready / error / hold)
- `payload/lab-manifest.schema.json` — hpa.lab_manifest.v1

Temel kurallar: HOLD hata değildir; HOLD kayıtta sayı gösterilmez ve hiçbir
değer uydurulmaz; error durumunda eski panel içeriği korunur.

## Telefon adayı uyumluluğu

- Donör CSS'i `.hpa-status` önekiyle kapsamlıdır ve `src/css/tokens.css`
  içindeki tokenları (`--proxy`, `--orange`, `--neon`, `--ink-faint`,
  `--bg-elev`, `--line`, `--mono`) fallback değerleriyle kullanır.
- D4, telefon adayının mevcut `scripts/publication-hold.mjs` yayın kapısıyla
  çakışmaz: donör opt-in'dir, mevcut boru hatları değiştirilmedi.
- Paket herhangi bir sayfaya otomatik bağlanmaz; entegrasyon aşağıdaki adımlarla
  yapılır.

## Entegrasyon (opsiyonel, adım adım)

1. **D2**: `status-system/status.css` dosyasını Vite CSS girişine ekleyin;
   `renderStatus(host, { state, label, detail, retry })` ile çağırın.
2. **D3**: Grafik motorlarını `mountViz({ containerId, init, holdWhen })`
   ile sarın; motor dosyalarının hesaplama mantığı değiştirilmez.
3. **D1**: Derleme zincirine
   `node donors/migration-002/dynamic-manifest/build-lab-manifest.mjs`
   adımını ekleyin; çıktı `public/assets/data/lab_manifest.json`.
4. **D4**: Katalog üretiminde
   `filterPublished(records, getMeta)` ile yayınlanmamış içeriği filtreleyin.

## Doğrulama

- Donör testleri: `node --test "donors/migration-002/tests/*.test.mjs"` → **20/20 geçti**
- Telefon adayı testleri: `node --test "tests/*.test.mjs"` → **23/23 geçti** (`npm run build` sonrası)
- Telefon adayı derlemesi: `npm run build` → **geçti** (build-yazi + vite + verify-publication-hold)

Test çalıştırması `public/assets/data/lab_manifest.json` üretir; bu dosya
paketin parçası değildir ve commitlenmez.

## Sınırlar

- Analitik motorların hesaplama mantığı değiştirilmedi.
- Canlı siteye yayın, deployment ve PR #108 üzerinde push/merge yapılmadı.
- `draft.md` gibi yayınlanmamış içerik kataloglara alınmaz (D4 sözleşmesi).
