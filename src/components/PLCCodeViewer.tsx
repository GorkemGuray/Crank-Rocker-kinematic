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
// ════════════════════════════════════════════════════════════════
//  Makine:  r=${F(p.r)}  l=${F(p.l)}  dx=${F(p.dx)}  dy=${F(p.dy)}
//           O2C=${F(p.o2c)}  CB=${F(p.cb)}  α=${F(p.alpha)}°
//  Kesim:   D=${F(p.D)}  tablaY=${F(p.tableY)}
//           wood=${F(p.woodThickness)}×${F(p.woodWidth)}  fenceX=${F(p.fenceX)}
//  Offset:  φ₀=${F(offsetDeg)}°
// ════════════════════════════════════════════════════════════════


// ════════════════════════════════════════════════════════════════
//  TYPE DEFINITION — sadece makine geometrisi (STRUCT giris)
//  Fonksiyonlar STRUCT donduremez, scalar + VAR_OUTPUT kullanir.
// ════════════════════════════════════════════════════════════════
TYPE MachineGeometry :
    STRUCT
        r         : LREAL;  // krank yaricapi           [mm]
        l         : LREAL;  // biyel uzunlugu           [mm]
        dx        : LREAL;  // O₂ milinin O₁'e gore X'i [mm]
        dy        : LREAL;  // O₂ milinin O₁'e gore Y'i [mm]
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
//  O2B GEOMETRY  (sabit, bir kere hesaplanir)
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
//  Geri donus: BOOL (gecerli ise TRUE). Ciktilari VAR_OUTPUT.
// ════════════════════════════════════════════════════════════════
FUNCTION fForwardKin : BOOL
VAR_INPUT
    geo      : MachineGeometry;
    O2B      : LREAL;
    betaRad  : LREAL;
    thetaDeg : LREAL;       // mekanik krank acisi [°]
END_VAR
VAR_IN_OUT
    prevBx   : LREAL;       // onceki B noktasi (branch secimi)
    prevBy   : LREAL;
END_VAR
VAR_OUTPUT
    Ax, Ay   : LREAL;
    Bx, By   : LREAL;
    Cx, Cy   : LREAL;
END_VAR
VAR
    rad, Ax_, Ay_ : LREAL;
    d, a, h       : LREAL;
    P2x, P2y      : LREAL;
    B1x, B1y      : LREAL;
    B2x, B2y      : LREAL;
    tB, tC        : LREAL;
    d1, d2        : LREAL;
END_VAR

    rad := DegToRad(thetaDeg);
    Ax_ := geo.r * COS(rad);
    Ay_ := geo.r * SIN(rad);

    d := SQRT((geo.dx - Ax_)*(geo.dx - Ax_) + (geo.dy - Ay_)*(geo.dy - Ay_));

    // Single-point singularity guard
    IF d < 0.001 OR (d > geo.l + O2B) OR (d < ABS(geo.l - O2B)) THEN
        fForwardKin := FALSE;
        RETURN;
    END_IF;

    a  := (geo.l*geo.l - O2B*O2B + d*d) / (2.0 * d);
    h  := SQRT(ABS(geo.l*geo.l - a*a));

    P2x := Ax_ + (a / d) * (geo.dx - Ax_);
    P2y := Ay_ + (a / d) * (geo.dy - Ay_);

    B1x := P2x - (h / d) * (geo.dy - Ay_);
    B1y := P2y + (h / d) * (geo.dx - Ax_);
    B2x := P2x + (h / d) * (geo.dy - Ay_);
    B2y := P2y - (h / d) * (geo.dx - Ax_);

    d1 := (B1x - prevBx)*(B1x - prevBx) + (B1y - prevBy)*(B1y - prevBy);
    d2 := (B2x - prevBx)*(B2x - prevBx) + (B2y - prevBy)*(B2y - prevBy);

    IF (prevBx = 0.0 AND prevBy = 0.0) OR (d1 <= d2) THEN
        Bx := B1x;  By := B1y;
    ELSE
        Bx := B2x;  By := B2y;
    END_IF;

    prevBx := Bx;  prevBy := By;

    tB := fAtan2(By - geo.dy, Bx - geo.dx);
    tC := tB - betaRad;

    Ax := Ax_;  Ay := Ay_;
    Cx := geo.dx + geo.O2C * COS(tC);
    Cy := geo.dy + geo.O2C * SIN(tC);
    fForwardKin := TRUE;
END_FUNCTION


// ════════════════════════════════════════════════════════════════
//  INVERSE KINEMATICS  (hedef derinlik → krank acisi)
//
//  HICBIR BASKA FONKSIYON CAGIRMAZ — tamamen standalone.
//  Dilediginiz yerden tek satirda cagirabilirsiniz.
// ════════════════════════════════════════════════════════════════
FUNCTION fInverseKin : LREAL
VAR_INPUT
    geo           : MachineGeometry;
    O2B           : LREAL;
    betaRad       : LREAL;
    sawDia        : LREAL;
    tableY        : LREAL;
    targetDepth   : LREAL;
    mechOffsetDeg : LREAL;
END_VAR
VAR_OUTPUT
    error : BOOL;
END_VAR
VAR
    targetCy     : LREAL;
    sinThetaC    : LREAL;
    thetaC, thetaB : LREAL;
    Bx_, By_     : LREAL;
    distO1B      : LREAL;
    gammaRad, phiRad : LREAL;
    physAngle    : LREAL;
END_VAR

    targetCy  := tableY + targetDepth - (sawDia / 2.0);
    sinThetaC := (targetCy - geo.dy) / geo.O2C;

    IF ABS(sinThetaC) > 1.0 THEN
        error := TRUE;  fInverseKin := 0.0;  RETURN;
    END_IF;

    thetaC := ${PI} - ASIN(sinThetaC);
    thetaB := thetaC + betaRad;

    Bx_ := geo.dx + O2B * COS(thetaB);
    By_ := geo.dy + O2B * SIN(thetaB);

    distO1B := SQRT(Bx_*Bx_ + By_*By_);
    IF (distO1B > geo.r + geo.l) OR (distO1B < ABS(geo.r - geo.l)) THEN
        error := TRUE;  fInverseKin := 0.0;  RETURN;
    END_IF;

    gammaRad := ACOS(MAX(-1.0, MIN(1.0,
        (geo.r*geo.r + distO1B*distO1B - geo.l*geo.l)
        / (2.0 * geo.r * distO1B)
    )));
    phiRad   := fAtan2(By_, Bx_);

    physAngle := (phiRad - gammaRad) * 180.0 / ${PI};
    physAngle := fNormDeg(physAngle);
    fInverseKin := fNormDeg(physAngle - mechOffsetDeg);
    error := FALSE;
END_FUNCTION


// ════════════════════════════════════════════════════════════════
//  MAIN PROGRAM  (her PLC cycle'inda cagrilir)
// ════════════════════════════════════════════════════════════════
PROGRAM TestereKinematik
VAR
    // ── Fiziksel Girisler ──
    Enable                : BOOL := TRUE;
    MotorAktuelAci        : LREAL;           // encoder [°]
    Hedef_Dalma_Derinligi : LREAL;           // HMI [mm]

    // ── Makine Sabitleri ──
    Geo : MachineGeometry := [
        r        := ${F(p.r)},
        l        := ${F(p.l)},
        dx       := ${F(p.dx)},
        dy       := ${F(p.dy)},
        O2C      := ${F(p.o2c)},
        CB       := ${F(p.cb)},
        alphaDeg := ${F(p.alpha)}
    ];
    SawDia    : LREAL := ${F(p.D)};
    TableY    : LREAL := ${F(p.tableY)};
    WoodThick : LREAL := ${F(p.woodThickness)};
    WoodWidth : LREAL := ${F(p.woodWidth)};
    FenceX    : LREAL := ${F(p.fenceX)};

    // ── Persistent (RETAIN gerekiyorsa ekle) ──
    InitDone  : BOOL := FALSE;
    MechOffset : LREAL := ${F(offsetDeg)};
    MaxCY     : LREAL := -999999.0;
    MaxCX     : LREAL := 0.0;

    // ── Calisma Degiskenleri ──
    O2B_val, Beta_val : LREAL;
    Dummy1, Dummy2    : LREAL;
    i                 : DINT;
    FwdAx, FwdAy      : LREAL;
    FwdBx, FwdBy      : LREAL;
    FwdCx, FwdCy      : LREAL;
    FwdOK             : BOOL;
    MinCY             : LREAL;

    // ── Hesaplanan Ciktilari ──
    CutDepth    : LREAL;
    IKCmdAngle  : LREAL;
    IKError     : BOOL;
    MechError   : BOOL;
    MinSawDia   : LREAL;
    MaxDepth    : LREAL;

    // ── Diagnostik ──
    RunCycles   : UDINT;
END_VAR

// ════════════════════════════════════════════════════════════════
IF NOT Enable THEN
    InitDone := FALSE;
    RunCycles := 0;
    RETURN;
END_IF;

RunCycles := RunCycles + 1;

// ════════════════════════════════════════════════════════════════
//  SECTION 0 — INIT (ilk cycle'da bir kere)
// ════════════════════════════════════════════════════════════════
IF NOT InitDone THEN

    Dummy1 := fO2BGeometry(Geo, O2Blen => O2B_val, betaRad => Beta_val);
    MinCY := 999999.0;
    MaxCY := -999999.0;

    FOR i := 0 TO 3599 DO
        Dummy1 := 0.0;  Dummy2 := 0.0;
        FwdOK := fForwardKin(Geo, O2B_val, Beta_val,
                             DINT_TO_LREAL(i) / 10.0,
                             Dummy1, Dummy2,
                             Ax => FwdAx, Ay => FwdAy,
                             Bx => FwdBx, By => FwdBy,
                             Cx => FwdCx, Cy => FwdCy);
        IF FwdOK THEN
            IF FwdCy < MinCY THEN
                MinCY      := FwdCy;
                MechOffset := DINT_TO_LREAL(i) / 10.0;
            END_IF;
            IF FwdCy > MaxCY THEN
                MaxCY := FwdCy;
                MaxCX := FwdCx;
            END_IF;
        END_IF;
    END_FOR;

    InitDone := TRUE;
END_IF;


// ════════════════════════════════════════════════════════════════
//  SECTION 1 — ILERI KINEMATIK (her cycle)
// ════════════════════════════════════════════════════════════════

Dummy1 := fO2BGeometry(Geo, O2Blen => O2B_val, betaRad => Beta_val);

FwdOK := fForwardKin(Geo, O2B_val, Beta_val,
                     fNormDeg(MotorAktuelAci + MechOffset),
                     Dummy1, Dummy2,
                     Ax => FwdAx, Ay => FwdAy,
                     Bx => FwdBx, By => FwdBy,
                     Cx => FwdCx, Cy => FwdCy);

MechError := NOT FwdOK;


// ════════════════════════════════════════════════════════════════
//  SECTION 2 — KESIM METRIKLERI
// ════════════════════════════════════════════════════════════════

CutDepth := MAX(0.0, FwdCy + (SawDia / 2.0) - TableY);
MaxDepth := MAX(0.0, (MaxCY + (SawDia / 2.0)) - TableY);

MinSawDia := 2.0 * SQRT(
        MAX( (MaxCX - (FenceX - WoodWidth)) * (MaxCX - (FenceX - WoodWidth)),
             (FenceX - MaxCX) * (FenceX - MaxCX) )
      + MAX(0.0, (TableY + WoodThick - MaxCY))
      * MAX(0.0, (TableY + WoodThick - MaxCY)) );


// ════════════════════════════════════════════════════════════════
//  SECTION 3 — TERS KINEMATIK (HMI hedef derinligi → motor acisi)
// ════════════════════════════════════════════════════════════════

IKCmdAngle := fInverseKin(Geo, O2B_val, Beta_val,
                           SawDia, TableY, Hedef_Dalma_Derinligi, MechOffset,
                           error => IKError);

END_PROGRAM`;
}
