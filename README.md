# Testere Mekanizması Kinematik Simülatörü

Krank-Sarkaç (Crank-Rocker) testere mekanizması için kinematik analiz, simülasyon, görselleştirme ve PLC kod üretimi aracı.

---

## Kullanım

```bash
npm install        # bağımlılıkları yükle
npm run dev        # geliştirme sunucusu → http://localhost:5173
npm run build      # üretim derlemesi → dist/
```

## Mimari

| Dizin/Dosya | Açıklama |
|---|---|
| `src/kinematics.ts` | İleri ve ters kinematik çözücü (JS) — ST kodu ile birebir uyumlu |
| `src/canvas-utils.ts` | High-DPI canvas ve auto-fit layout yardımcıları |
| `src/components/SimulationCanvas.tsx` | Canlı simülasyon (animasyon, ahşap kesme, metrikler, IK) |
| `src/components/BlueprintCanvas.tsx` | Teknik şema (ölçülendirme, mafsal etiketleri, skala barı) |
| `src/components/StrokeDiagramCanvas.tsx` | Dalma derinliği / açı grafiği |
| `src/components/PLCCodeViewer.tsx` | PLC Structured Text kod üretici |
| `st_code` | Sysmac Studio (IEC 61131-3) ST kodu — referans dosyası |

## Kinematik Model

Dört-kol mekanizması (four-bar linkage):

- **O₁** → Krank merkezi (orijin)
- **A** → Krank pimi
- **B** → Biyel-Sarkaç mafsalı
- **C** → Testere merkezi
- **O₂** → Sarkaç sabit pivotu (`dx`, `dy`)

### Parametreler

| Parametre | Açıklama | Birim |
|---|---|---|
| `r` | Krank yarıçapı | mm |
| `l` | Biyel uzunluğu | mm |
| `dx`, `dy` | O₂ pivot konumu (O₁'e göre) | mm |
| `O2C` | Sarkaç kolu | mm |
| `CB` | Pim ofset mesafesi | mm |
| `alpha` | Pim ofset açısı | ° |
| `D` | Testere bıçak çapı | mm |
| `tableY` | Kesim tablası yüksekliği | mm |
| `woodThickness` | Kesilecek malzeme kalınlığı | mm |
| `woodWidth` | Kesilecek malzeme genişliği | mm |
| `fenceX` | Kılavuz dayama konumu | mm |

## Sürümler

| Katman | Dosya | Dil |
|---|---|---|
| Simülasyon | `src/kinematics.ts` | TypeScript |
| PLC Kodu | `st_code` | IEC 61131-3 ST (Omron Sysmac NX/NJ) |
| PLC Kod Üretici | `src/components/PLCCodeViewer.tsx` | Dinamik ST çıktı |

Tüm katmanlar aynı matematiksel modeli kullanır.
