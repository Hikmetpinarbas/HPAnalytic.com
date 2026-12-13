# ROLLBACK — vibe/lab-product-migration-62ca0d

Ana dal (`main`) hiçbir adımda değiştirilmedi: merge/push/deploy yapılmadı
(`publication_authorized=false`, `review_required=true`). Tüm çalışma
`vibe/lab-product-migration-62ca0d` dalında, bağımsız geri alınabilir
patch'ler halindedir.

## Dal hiyerarşisi

```
main (68d0fdc)
└─ vibe/lab-frontend-integration-f1cfd9 (d1dbb09 — önceki Data Lab çalışması, korunuyor)
   └─ vibe/lab-product-migration-62ca0d
      4182f7c feat(status)   — ortak durum sistemi
      a22450f feat(catalog)  — paylaşımlı katalog modülü
      d4fe5ff feat(mount)    — mount adaptörü + dinamik manifest
      0cc13b5 feat(gallery)  — datalab-gallery.html
      7f0f921 fix(gate)      — yayın kapısı + hayalet kayıt temizliği
      33f1cc1 test(compat)   — uyumluluk testleri + mobil menü düzeltmesi
```

## Patch bazlı geri alma

Her patch kendi commit'idir; `git revert <sha>` ile tek tek geri alınabilir.
Sıra önemli değil; hiçbiri diğerinin dosyalarını yeniden yazmıyor.

| Patch | Commit | Geri almanın etkisi |
|---|---|---|
| Ortak durum sistemi | 4182f7c | hpa-status kutuları kaybolur; lab sayfaları eski düz metin yükleme durumuna döner |
| Paylaşımlı katalog | a22450f | lab-main manifest beklentisi bozulur; yalnızca 4182f7c ile birlikte al |
| Mount + manifest | d4fe5ff | Sabit sayılar geri gelmez (HTML zaten temizlendi); grafikler eski flag mantığına döner |
| Galeri sayfası | 0cc13b5 | datalab-gallery.html ve hub kapısı kaldırılır |
| Yayın kapısı | 7f0f921 | draft.md yeniden yayına girer; articles.json'daki hayalet kayıtlar geri gelmez (git'te durur) |
| Testler + menü | 33f1cc1 | Mobil menü kopya-buton hatası geri gelir |

## Tam geri dönüş (dal seviyesi)

```bash
# Çalışma dalını tamamen düşür (main ve donör dalı etkilenmez):
git checkout main
git branch -D vibe/lab-product-migration-62ca0d

# Yalnızca bu görevin commit'lerini atıp donör durumuna dön:
git checkout vibe/lab-frontend-integration-f1cfd9
git branch -f vibe/lab-product-migration-62ca0d d1dbb09
```

## Üretilen artefaktların temizliği

Bu dosyalar build çıktısıdır; geri alma sonrası silinmeleri güvenlidir:

```bash
rm -f public/assets/data/lab_manifest.json \
      public/assets/js/lab-catalog-embed.js \
      public/assets/css/status.css
rm -rf dist
```

`public/assets/data/articles.json` için: dal geri alınırsa `git checkout
<dal> -- public/assets/data/articles.json` ile eski hali döner. Dikkat: eski
hali, HTML'i olmayan 15 kayıt içerir (carousel bunlara bağlanırdı).

## Doğrulama

Geri alma sonrası:

```bash
npm install
npm run build   # main'de split-type hatasıyla kırılır (bilinen sorun, bu dalda çözüldü)
npm test        # bu dalda 42/42 geçer
```

Not: `main` dalında `npm run build` split-type çözümlenemediği için başarısızdır
bu dalın birleşmeyen tek bağımlılık düzeltmesidir; integration.patch bu düzeltmeyi
de taşır.
