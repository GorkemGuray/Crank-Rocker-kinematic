import { useMemo } from 'react';
import { KinematicParams } from '../types';

interface Props {
  params: KinematicParams;
  zeroPhase: number;
}

export const PLCCodeViewer: React.FC<Props> = ({ params, zeroPhase }) => {
  const code = useMemo(() => generateCode(params, zeroPhase), [params, zeroPhase]);

  return (
    <div className="w-full border border-gray-200 rounded bg-white shadow-sm">
      <div className="border-b border-gray-200 px-3 py-2 text-xs text-gray-500 font-medium flex items-center justify-between">
        <span>Structured Text (IEC 61131-3) — Sysmac Studio / NX-NJ</span>
        <button
          onClick={() => navigator.clipboard.writeText(code)}
          className="text-indigo-600 hover:text-indigo-800 transition"
        >
          Kopyala
        </button>
      </div>
      <pre className="text-xs leading-relaxed font-mono text-gray-800 overflow-x-auto p-4 whitespace-pre">{code}</pre>
    </div>
  );
};

const F = (n: number) => n.toFixed(1);
const PI = '3.14159265359';

function generateCode(p: KinematicParams, offsetDeg: number): string {
return `// ════════════════════════════════════════════════════════════════
//  CRANK-ROCKER SAW · KINEMATICS
//  IEC 61131-3 ST · Omron Sysmac NX/NJ
//
//  KOORDINAT SISTEMI:
//    Y — yanal (lateral), testere burada hareket eder
//    Z — dikey (vertical), testere yukari kalkar
//    X — besleme (3. boyut, 2D modelde yok)
// ════════════════════════════════════════════════════════════════
//  Makine:  r=${F(p.r)}  l=${F(p.l)}  dy=${F(p.dy)}  dz=${F(p.dz)}
//           O2C=${F(p.o2c)}  CB=${F(p.cb)}  α=${F(p.alpha)}°
//  Kesim:   D=${F(p.D)}  tableZ=${F(p.tableZ)}
//           wood=${F(p.woodThickness)}×${F(p.woodWidth)}  fenceY=${F(p.fenceY)}
//  Offset:  φ₀=${F(offsetDeg)}°
// ════════════════════════════════════════════════════════════════


// ════════════════════════════════════════════════════════════════
//  TYPE DEFINITION
// ════════════════════════════════════════════════════════════════
TYPE MachineGeometry :
    STRUCT
        r         : LREAL;  // krank yaricapi           [mm]
        l         : LREAL;  // biyel uzunlugu           [mm]
        dy        : LREAL;  // O₂ Y-ofset (lateral)     [mm]
        dz        : LREAL;  // O₂ Z-ofset (dikey)       [mm]
        O2C       : LREAL;  // sarkac kolu              [mm]
        CB        : LREAL;  // pim ofseti               [mm]
        alphaDeg  : LREAL;  // pim ofset acisi          [°]
    END_STRUCT
END_TYPE


// ════════════════════════════════════════════════════════════════
//  UTILITIES
// ════════════════════════════════════════════════════════════════

FUNCTION fAtan2 : LREAL
VAR_INPUT
    y : LREAL;
    x : LREAL;
END_VAR
    IF      x > 0.0              THEN fAtan2 := ATAN(y / x);
    ELSIF   x < 0.0 AND y >= 0.0 THEN fAtan2 := ATAN(y / x) + ${PI};
    ELSIF   x < 0.0 AND y < 0.0  THEN fAtan2 := ATAN(y / x) - ${PI};
    ELSIF   x = 0.0 AND y > 0.0  THEN fAtan2 := ${PI} / 2.0;
    ELSIF   x = 0.0 AND y < 0.0  THEN fAtan2 := -${PI} / 2.0;
    ELSE                               fAtan2 := 0.0;
    END_IF;
END_FUNCTION

FUNCTION fNormDeg : LREAL
VAR_INPUT
    angle : LREAL;
END_VAR
    fNormDeg := angle - LREAL_TO_DINT(angle / 360.0) * 360.0;
    IF fNormDeg < 0.0 THEN fNormDeg := fNormDeg + 360.0; END_IF;
END_FUNCTION


// ════════════════════════════════════════════════════════════════
//  O2B GEOMETRY
// ════════════════════════════════════════════════════════════════
FUNCTION fO2BGeometry : LREAL
VAR_INPUT
    geo : MachineGeometry;
END_VAR
VAR_OUTPUT
    O2Blen  : LREAL;
    betaRad : LREAL;
END_VAR
VAR
    aRad : LREAL;
END_VAR
    aRad   := DegToRad(geo.alphaDeg);
    O2Blen := SQRT(geo.O2C*geo.O2C + geo.CB*geo.CB
                 - 2.0 * geo.O2C * geo.CB * COS(${PI} - aRad));
    IF O2Blen > 0.0 THEN
        betaRad := ACOS(MAX(-1.0, MIN(1.0,
            (geo.O2C*geo.O2C + O2Blen*O2Blen - geo.CB*geo.CB)
            / (2.0 * geo.O2C * O2Blen)
        )));
    ELSE
        betaRad := 0.0;
    END_IF;
    fO2BGeometry := O2Blen;
END_FUNCTION


// ════════════════════════════════════════════════════════════════
//  FORWARD KINEMATICS  (krank acisi → mekanizma posizyonu)
//  Koordinatlar: A, B, C noktalarinda (Y, Z) kullanilir
// ════════════════════════════════════════════════════════════════
FUNCTION fForwardKin : BOOL
VAR_INPUT
    geo      : MachineGeometry;
    O2B      : LREAL;
    betaRad  : LREAL;
    thetaDeg : LREAL;
END_VAR
VAR_IN_OUT
    prevBy   : LREAL;
    prevBz   : LREAL;
END_VAR
VAR_OUTPUT
    Ay, Az   : LREAL;
    By, Bz   : LREAL;
    Cy, Cz   : LREAL;
END_VAR
VAR
    rad, Ay_, Az_ : LREAL;
    d, a, h       : LREAL;
    P2y, P2z      : LREAL;
    B1y, B1z      : LREAL;
    B2y, B2z      : LREAL;
    tB, tC        : LREAL;
    d1, d2        : LREAL;
END_VAR

    rad := DegToRad(thetaDeg);
    Ay_ := geo.r * COS(rad);
    Az_ := geo.r * SIN(rad);

    d := SQRT((geo.dy - Ay_)*(geo.dy - Ay_) + (geo.dz - Az_)*(geo.dz - Az_));

    IF d < 0.001 OR (d > geo.l + O2B) OR (d < ABS(geo.l - O2B)) THEN
        fForwardKin := FALSE;
        RETURN;
    END_IF;

    a  := (geo.l*geo.l - O2B*O2B + d*d) / (2.0 * d);
    h  := SQRT(ABS(geo.l*geo.l - a*a));

    P2y := Ay_ + (a / d) * (geo.dy - Ay_);
    P2z := Az_ + (a / d) * (geo.dz - Az_);

    B1y := P2y - (h / d) * (geo.dz - Az_);
    B1z := P2z + (h / d) * (geo.dy - Ay_);
    B2y := P2y + (h / d) * (geo.dz - Az_);
    B2z := P2z - (h / d) * (geo.dy - Ay_);

    d1 := (B1y - prevBy)*(B1y - prevBy) + (B1z - prevBz)*(B1z - prevBz);
    d2 := (B2y - prevBy)*(B2y - prevBy) + (B2z - prevBz)*(B2z - prevBz);

    IF (prevBy = 0.0 AND prevBz = 0.0) OR (d1 <= d2) THEN
        By := B1y;  Bz := B1z;
    ELSE
        By := B2y;  Bz := B2z;
    END_IF;

    prevBy := By;  prevBz := Bz;

    tB := fAtan2(Bz - geo.dz, By - geo.dy);
    tC := tB - betaRad;

    Ay := Ay_;  Az := Az_;
    Cy := geo.dy + geo.O2C * COS(tC);
    Cz := geo.dz + geo.O2C * SIN(tC);
    fForwardKin := TRUE;
END_FUNCTION


// ════════════════════════════════════════════════════════════════
//  INVERSE KINEMATICS  (hedef Z-derinligi → krank acisi)
//  Tamamen standalone — baska fonksiyon cagirmaz.
//
//  KULLANIM:
//    targetDepth: tabla Z=0 referans. Pozitif = tablanin ustu,
//                 negatif = tablanin alti (testere bekleme).
//    Donus: motorun gitmesi gereken acı (φ₀ offsetli).
//    Kullanici ek olarak +/- motor offset ekleyebilir.
// ════════════════════════════════════════════════════════════════
FUNCTION fInverseKin : LREAL
VAR_INPUT
    geo           : MachineGeometry;
    O2B           : LREAL;
    betaRad       : LREAL;
    sawDia        : LREAL;
    tableZ        : LREAL;
    targetDepth   : LREAL;
    mechOffsetDeg : LREAL;
END_VAR
VAR_OUTPUT
    error : BOOL;
END_VAR
VAR
    targetCz     : LREAL;
    sinThetaC    : LREAL;
    thetaC, thetaB : LREAL;
    By_, Bz_     : LREAL;
    distO1B      : LREAL;
    gammaRad, phiRad : LREAL;
    physAngle    : LREAL;
END_VAR

    targetCz  := tableZ + targetDepth - (sawDia / 2.0);
    sinThetaC := (targetCz - geo.dz) / geo.O2C;

    IF ABS(sinThetaC) > 1.0 THEN
        error := TRUE;  fInverseKin := 0.0;  RETURN;
    END_IF;

    thetaC := ${PI} - ASIN(sinThetaC);
    thetaB := thetaC + betaRad;

    By_ := geo.dy + O2B * COS(thetaB);
    Bz_ := geo.dz + O2B * SIN(thetaB);

    distO1B := SQRT(By_*By_ + Bz_*Bz_);
    IF (distO1B > geo.r + geo.l) OR (distO1B < ABS(geo.r - geo.l)) THEN
        error := TRUE;  fInverseKin := 0.0;  RETURN;
    END_IF;

    gammaRad := ACOS(MAX(-1.0, MIN(1.0,
        (geo.r*geo.r + distO1B*distO1B - geo.l*geo.l)
        / (2.0 * geo.r * distO1B)
    )));
    phiRad   := fAtan2(Bz_, By_);

    physAngle := (phiRad - gammaRad) * 180.0 / ${PI};
    physAngle := fNormDeg(physAngle);
    fInverseKin := fNormDeg(physAngle - mechOffsetDeg);
    error := FALSE;
END_FUNCTION


// ════════════════════════════════════════════════════════════════
//  CUT WINDOW  (ahsabin geometrisine gore giris/cikis acilari)
//  1° adimla 360 iterasyon — init'te bir kere calisir.
// ════════════════════════════════════════════════════════════════
FUNCTION fCutWindow : BOOL
VAR_INPUT
    geo       : MachineGeometry;
    O2B       : LREAL;
    betaRad   : LREAL;
    sawDia    : LREAL;
    tableZ    : LREAL;
    woodThick : LREAL;
    woodWidth : LREAL;
    fenceY    : LREAL;
    mechOffsetDeg : LREAL;
END_VAR
VAR_OUTPUT
    entryAngle : LREAL;
    exitAngle  : LREAL;
    parkAngle  : LREAL;
END_VAR
VAR
    sr, woodLeftY, woodTopZ : LREAL;
    a : DINT;
    prevBy, prevBz : LREAL;
    Ay, Az, By, Bz, Cy, Cz : LREAL;
    valid, cutting, prevCutting, foundEntry, foundExit : BOOL;
    ikErr : BOOL;
END_VAR

    sr := sawDia / 2.0;
    woodLeftY := fenceY - woodWidth;
    woodTopZ  := tableZ + woodThick;
    foundEntry := FALSE; foundExit := FALSE;
    entryAngle := 0.0; exitAngle := 0.0;
    prevCutting := FALSE;

    FOR a := 0 TO 359 DO
        prevBy := 0.0; prevBz := 0.0;
        valid := fForwardKin(geo, O2B, betaRad, DINT_TO_LREAL(a),
                             prevBy, prevBz,
                             Ay => Ay, Az => Az,
                             By => By, Bz => Bz,
                             Cy => Cy, Cz => Cz);
        IF NOT valid THEN
            prevCutting := FALSE;
        ELSE
            cutting := (Cz - sr) < woodTopZ AND (Cz + sr) > tableZ
                   AND (Cy - sr) < fenceY AND (Cy + sr) > woodLeftY;

            IF NOT prevCutting AND cutting AND NOT foundEntry THEN
                entryAngle := DINT_TO_LREAL(a);
                foundEntry := TRUE;
            END_IF;
            IF prevCutting AND NOT cutting AND NOT foundExit THEN
                exitAngle := DINT_TO_LREAL(a);
                foundExit := TRUE;
            END_IF;
            prevCutting := cutting;
        END_IF;
    END_FOR;

    IF foundEntry AND NOT foundExit THEN
        exitAngle := 360.0;
    END_IF;

    parkAngle := fInverseKin(geo, O2B, betaRad, sawDia, tableZ, -5.0, mechOffsetDeg,
                             error => ikErr);

    entryAngle := fNormDeg(entryAngle - mechOffsetDeg);
    exitAngle  := fNormDeg(exitAngle  - mechOffsetDeg);
    fCutWindow := foundEntry;
END_FUNCTION


PROGRAM TestereKinematik
VAR
    // ── Girisler ──
    Enable                : BOOL := TRUE;
    MotorAktuelAci        : LREAL;
    Hedef_Dalma_Derinligi : LREAL;

    // ── Makine Sabitleri ──
    Geo : MachineGeometry := [
        r        := ${F(p.r)},
        l        := ${F(p.l)},
        dy       := ${F(p.dy)},
        dz       := ${F(p.dz)},
        O2C      := ${F(p.o2c)},
        CB       := ${F(p.cb)},
        alphaDeg := ${F(p.alpha)}
    ];
    SawDia    : LREAL := ${F(p.D)};
    TableZ    : LREAL := ${F(p.tableZ)};
    WoodThick : LREAL := ${F(p.woodThickness)};
    WoodWidth : LREAL := ${F(p.woodWidth)};
    FenceY    : LREAL := ${F(p.fenceY)};

    // ── Persistent ──
    InitDone   : BOOL := FALSE;
    MechOffset : LREAL := ${F(offsetDeg)};
    MaxCZ      : LREAL := -999999.0;
    MaxCY      : LREAL := 0.0;

    // ── Calisma ──
    O2B_val, Beta_val : LREAL;
    Dummy1, Dummy2    : LREAL;
    i                 : DINT;
    FwdAy, FwdAz      : LREAL;
    FwdBy, FwdBz      : LREAL;
    FwdCy, FwdCz      : LREAL;
    FwdOK             : BOOL;
    MinCZ             : LREAL;

    // ── Ciktilar ──
    CutDepth   : LREAL;
    IKCmdAngle : LREAL;
    IKError    : BOOL;
    MechError  : BOOL;
    MinSawDia  : LREAL;
    MaxDepth   : LREAL;
    CutEntryAngle : LREAL;
    CutExitAngle  : LREAL;
    ParkAngle     : LREAL;

    RunCycles  : UDINT;
END_VAR

// ════════════════════════════════════════════════════════════════
IF NOT Enable THEN
    InitDone := FALSE; RunCycles := 0; RETURN;
END_IF;
RunCycles := RunCycles + 1;

// ════════════════════════════════════════════════════════════════
//  SECTION 0 — INIT
// ════════════════════════════════════════════════════════════════
IF NOT InitDone THEN
    Dummy1 := fO2BGeometry(Geo, O2Blen => O2B_val, betaRad => Beta_val);
    MinCZ := 999999.0; MaxCZ := -999999.0;

    FOR i := 0 TO 3599 DO
        Dummy1 := 0.0;  Dummy2 := 0.0;
        FwdOK := fForwardKin(Geo, O2B_val, Beta_val,
                             DINT_TO_LREAL(i) / 10.0,
                             Dummy1, Dummy2,
                             Ay => FwdAy, Az => FwdAz,
                             By => FwdBy, Bz => FwdBz,
                             Cy => FwdCy, Cz => FwdCz);
        IF FwdOK THEN
            IF FwdCz < MinCZ THEN
                MinCZ      := FwdCz;
                MechOffset := DINT_TO_LREAL(i) / 10.0;
            END_IF;
            IF FwdCz > MaxCZ THEN
                MaxCZ := FwdCz;
                MaxCY := FwdCy;
            END_IF;
        END_IF;
    END_FOR;
    InitDone := TRUE;

    // Cut window — mech offset hazir, sah simdi hesapla
    Dummy1 := fCutWindow(Geo, O2B_val, Beta_val,
                         SawDia, TableZ, WoodThick, WoodWidth, FenceY, MechOffset,
                         entryAngle => CutEntryAngle,
                         exitAngle  => CutExitAngle,
                         parkAngle  => ParkAngle);
END_IF;

// ════════════════════════════════════════════════════════════════
//  SECTION 1 — ILERI KINEMATIK
// ════════════════════════════════════════════════════════════════
Dummy1 := fO2BGeometry(Geo, O2Blen => O2B_val, betaRad => Beta_val);

FwdOK := fForwardKin(Geo, O2B_val, Beta_val,
                     fNormDeg(MotorAktuelAci + MechOffset),
                     Dummy1, Dummy2,
                     Ay => FwdAy, Az => FwdAz,
                     By => FwdBy, Bz => FwdBz,
                     Cy => FwdCy, Cz => FwdCz);

MechError := NOT FwdOK;

// ════════════════════════════════════════════════════════════════
//  SECTION 2 — KESIM METRIKLERI
// ════════════════════════════════════════════════════════════════
CutDepth := MAX(0.0, FwdCz + (SawDia / 2.0) - TableZ);
MaxDepth := MAX(0.0, (MaxCZ + (SawDia / 2.0)) - TableZ);

MinSawDia := 2.0 * SQRT(
        MAX( (MaxCY - (FenceY - WoodWidth)) * (MaxCY - (FenceY - WoodWidth)),
             (FenceY - MaxCY) * (FenceY - MaxCY) )
      + MAX(0.0, (TableZ + WoodThick - MaxCZ))
      * MAX(0.0, (TableZ + WoodThick - MaxCZ)) );

// ════════════════════════════════════════════════════════════════
//  SECTION 3 — TERS KINEMATIK
// ════════════════════════════════════════════════════════════════
IKCmdAngle := fInverseKin(Geo, O2B_val, Beta_val,
                           SawDia, TableZ, Hedef_Dalma_Derinligi, MechOffset,
                           error => IKError);

END_PROGRAM`;
}
