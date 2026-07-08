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

## PLC Structured Text (IEC 61131-3)

ST kodu iki şekilde kullanılabilir: `src/components/PLCCodeViewer.tsx`'ten kopyalayarak (parametreler simülasyondaki değerlerle önceden doldurulmuştur) veya `st_code` referans dosyasını Sysmac Studio'ya aktararak.

### Fonksiyonlar

#### `fForwardKin` — İleri Kinematik

| Yön | Parametre | Tip | Açıklama |
|---|---|---|---|
| Giriş | `geo` | `MachineGeometry` | Makine sabitleri (r, l, dy, dz, O2C, CB, alphaDeg) |
| Giriş | `O2B`, `betaRad` | `LREAL` | `fO2BGeometry` çıktısı (init'te bir kere hesaplanır) |
| Giriş | `thetaDeg` | `LREAL` | Mekanik krank açısı [°] |
| G/Ç | `prevBy`, `prevBz` | `LREAL` | Önceki B noktası (branch seçimi için, persist edilmeli) |
| Çıkış | `Ay`, `Az` | `LREAL` | Krank pimi (A noktası) koordinatları [mm] |
| Çıkış | `By`, `Bz` | `LREAL` | Biyel-sarkaç mafsalı (B noktası) [mm] |
| Çıkış | `Cy`, `Cz` | `LREAL` | Testere merkezi (C noktası) [mm] |
| Dönüş | — | `BOOL` | Geçerli konum ise `TRUE`, kilitlenme varsa `FALSE` |

#### `fInverseKin` — Ters Kinematik

| Yön | Parametre | Tip | Açıklama |
|---|---|---|---|
| Giriş | `geo` | `MachineGeometry` | Makine sabitleri |
| Giriş | `O2B`, `betaRad` | `LREAL` | `fO2BGeometry` çıktısı |
| Giriş | `sawDia` | `LREAL` | Testere çapı (D) [mm] |
| Giriş | `tableZ` | `LREAL` | Tabla Z=0 referansı [mm] |
| Giriş | `targetDepth` | `LREAL` | Hedef derinlik [mm] (pozitif=tabla üstü, negatif=tabla altı) |
| Giriş | `mechOffsetDeg` | `LREAL` | Mekanik sıfır ofseti (φ₀) [°] |
| Çıkış | `error` | `BOOL` | Fiziksel limit aşıldıysa `TRUE` |
| Dönüş | — | `LREAL` | Motor açısı [°] (φ₀ offseti uygulanmış) |

#### `fCutWindow` — Kesim Penceresi

| Yön | Parametre | Tip | Açıklama |
|---|---|---|---|
| Giriş | `geo`, `O2B`, `betaRad` | — | Makine geometrisi |
| Giriş | `sawDia`, `tableZ` | `LREAL` | Bıçak çapı ve tabla Z |
| Giriş | `woodThick`, `woodWidth`, `fenceY` | `LREAL` | Ahşap ölçüleri ve dayama |
| Giriş | `mechOffsetDeg` | `LREAL` | Mekanik ofset |
| Çıkış | `entryAngle` | `LREAL` | Testerenin ahşaba ilk değdiği motor açısı [°] |
| Çıkış | `exitAngle` | `LREAL` | Testerenin ahşabı terk ettiği motor açısı [°] |
| Çıkış | `parkAngle` | `LREAL` | Bekleme konumu (-5mm tabla altı) motor açısı [°] |
| Dönüş | — | `BOOL` | Kesim tespit edildiyse `TRUE` |

### Kullanım senaryosu

```
1. fO2BGeometry     → O2B_len, betaRad     (init, bir kere)
2. fForwardKin       → A/B/C koordinatları  (her cycle)
3. fCutWindow        → giriş/çıkış açıları  (init, bir kere)
4. fInverseKin(hedefDerinlik) → motor açısı (çağrıldıkça)

Motor surus:
  - Bekle: parkAngle °
  - Kesime gir: entryAngle °
  - Kesim: entryAngle → exitAngle arası
  - fInverseKin(-5) ile tekrar bekleme acisi
```

### Notlar

- Fonksiyonlar `STRUCT` döndüremez, bu nedenle çoklu çıktılar `VAR_OUTPUT` ile alınır
- `ATAN2` yerine `fAtan2` utility fonksiyonu kullanılır (Sysmac'ta `ATAN2` yok)
- `ACOS` her yerde `MAX(-1, MIN(1, ...))` ile clamp'lenmiştir
- Singülerlik: `d < 0.001` durumunda `fForwardKin` `FALSE` döndürür
- Tüm fonksiyonlar standalone'dır — `fInverseKin` hiçbir başka fonksiyon çağırmaz

## Sürümler

| Katman | Dosya | Dil |
|---|---|---|
| Simülasyon | `src/kinematics.ts` | TypeScript |
| PLC Kodu | `st_code` | IEC 61131-3 ST (Omron Sysmac NX/NJ) |
| PLC Kod Üretici | `src/components/PLCCodeViewer.tsx` | Dinamik ST çıktı |

Üç katman da aynı matematiksel modeli kullanır. Detaylar için `AGENTS.md`'ye bakın.
