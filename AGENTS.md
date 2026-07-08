# Bu repo için geliştirme notları

## Kinematik Uyumluluk

Üç katman aynı modeli kullanır — biri değişirse diğer ikisi de değişmelidir:

1. `src/kinematics.ts` — JS simülasyon
2. `st_code` — Sysmac Studio ST kodu
3. `PLCCodeViewer.tsx` — ST kod üretici

### Koordinat Sistemi

Makinede ahşap X ekseninde beslenir. 2D modelde:
- **Y** = yanal (lateral) — canvas'ta yatay eksen
- **Z** = düşey (vertical) — canvas'ta dikey eksen, testere yukarı çıkar

### Kurallar

- `solveKinematics()` ↔ `fForwardKin()`: aynı gövde
- `solveInverseKinematics()` ↔ `fInverseKin()`: aynı gövde, validation yok
- `findZeroPhase()` ↔ Init sweep: aynı mantık
- `ACOS` kullanılan her yerde `MAX(-1, MIN(1, ...))` clamp zorunlu
- `d < 0.001` singülerlik kontrolü her iki tarafta da olmalı

## PLC Kodu (Sysmac / IEC 61131-3)

- Fonksiyonlar STRUCT döndüremez — `VAR_OUTPUT` kullan
- `ATAN2` yok — `fAtan2` utility fonksiyonu kullan
- `MAX()` ve `MIN()` kullanılabilir
- `RETURN` desteklenir

## ST Taste

- ST kodu IEC 61131-3 standardına uygun olmalıdır
- Sysmac Studio'da (Omron NX/NJ) test edilmiştir
