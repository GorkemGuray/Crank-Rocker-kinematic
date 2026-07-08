# Testere Mekanizması Kinematik Simülatörü

Krank-Sarkaç (Crank-Rocker) testere mekanizması için kinematik analiz, simülasyon, görselleştirme ve PLC kod üretimi aracı.

---

## Kullanım

```bash
npm install        # bağımlılıkları yükle
npm run dev        # geliştirme sunucusu → http://localhost:5173
npm run build      # üretim derlemesi → dist/
```

## Koordinat Sistemi

| Eksen | Açıklama | 2D'de |
|---|---|---|
| **Y** | Yanal (lateral) | Canvas'ta yatay |
| **Z** | Düşey (vertical), testere yukarı çıkar | Canvas'ta dikey |
| **X** | Besleme yönü (ahşap akışı) | 2D modelde yok |

Tabla Z=0 referans noktasıdır. Pozitif Z = tabla üstü, negatif Z = tabla altı.

## Mimari

| Dizin/Dosya | Açıklama |
|---|---|
| `src/kinematics.ts` | İleri kinematik, ters kinematik, cut window (JS) |
| `src/canvas-utils.ts` | High-DPI canvas ve auto-fit layout |
| `src/components/SimulationCanvas.tsx` | Canlı simülasyon + kesim penceresi |
| `src/components/BlueprintCanvas.tsx` | Teknik şema (ölçülendirme, skala) |
| `src/components/StrokeDiagramCanvas.tsx` | Dalma derinliği / açı grafiği |
| `src/components/PLCCodeViewer.tsx` | ST kod üretici (dinamik) |
| `st_code` | Sysmac Studio ST referansı |
| `AGENTS.md` | Geliştirme notları ve uyumluluk kuralları |

## Kinematik Model

Dört-kol mekanizması (four-bar linkage):

- **O₁** → Krank merkezi (orijin)
- **A** → Krank pimi
- **B** → Biyel-Sarkaç mafsalı
- **C** → Testere merkezi
- **O₂** → Sarkaç sabit pivotu (`dy`, `dz`)

### Parametreler

| Parametre | Açıklama | Birim |
|---|---|---|
| `r` | Krank yarıçapı | mm |
| `l` | Biyel uzunluğu | mm |
| `dy`, `dz` | O₂ pivot konumu (Y=lateral, Z=düşey) | mm |
| `O2C` | Sarkaç kolu | mm |
| `CB` | Pim ofset mesafesi | mm |
| `alpha` | Pim ofset açısı | ° |
| `D` | Testere bıçak çapı | mm |
| `tableZ` | Kesim tablası Z=0 referansı | mm |
| `woodThickness` | Malzeme kalınlığı | mm |
| `woodWidth` | Malzeme genişliği | mm |
| `fenceY` | Kılavuz dayama konumu (Y) | mm |

## Özellikler

- **Canlı simülasyon** — delta-time animasyon, ahşap kesme görselleştirmesi
- **Teknik şema** — ölçülendirme, mafsal etiketleri, skala barı
- **Strok diyagramı** — 0-360° dalma derinliği eğrisi
- **Kesim penceresi** — ahşap kalınlık/genişlik ve bıçak çapına göre motor giriş/çıkış açılarını hesaplar
- **Park/Kesim IK** — bekleme konumu (-5mm tabla altı) ve kesim hedefi için motor açıları
- **Motor offset** — kullanıcı tüm açılara ± manuel düzeltme ekleyebilir
- **PLC ST kod üretici** — parametre değiştikçe güncellenen IEC 61131-3 kodu
- **Preset şablonları** — farklı makine konfigürasyonlarına tek tıkla geçiş

## Sürümler

| Katman | Dosya | Dil |
|---|---|---|
| Simülasyon | `src/kinematics.ts` | TypeScript |
| PLC Kodu | `st_code` | IEC 61131-3 ST (Omron Sysmac NX/NJ) |
| PLC Kod Üretici | `src/components/PLCCodeViewer.tsx` | Dinamik ST çıktı |

Üç katman da aynı matematiksel modeli kullanır. Detaylar için `AGENTS.md`'ye bakın.
