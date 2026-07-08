import { KinematicParams, Point, KinematicResult, IKResult, CutWindow } from './types';

// Krank-sarkaç mekanizması kinematik çözücü
// Koordinat sistemi: Y = yanal (yatay), Z = düşey (testere yukarı çıkar)
export const solveKinematics = (angleDeg: number, params: KinematicParams, prevB?: Point | null): KinematicResult => {
  const rad = (angleDeg * Math.PI) / 180;
  const alphaRad = (params.alpha * Math.PI) / 180;

  const Ay = params.r * Math.cos(rad);
  const Az = params.r * Math.sin(rad);

  const O2y = params.dy;
  const O2z = params.dz;

  const O2B_len = Math.sqrt(
    params.o2c ** 2 + 
    params.cb ** 2 - 
    2 * params.o2c * params.cb * Math.cos(Math.PI - alphaRad)
  );
  
  let betaRad = 0;
  if (O2B_len > 0) {
    betaRad = Math.acos(
      Math.max(-1, Math.min(1, (params.o2c ** 2 + O2B_len ** 2 - params.cb ** 2) / (2 * params.o2c * O2B_len)))
    );
  }

  const d = Math.sqrt((O2y - Ay) ** 2 + (O2z - Az) ** 2);
  let By = 0, Bz = 0, Cy = 0, Cz = 0, error = false;

  if (d < 0.001 || d > params.l + O2B_len || d < Math.abs(params.l - O2B_len)) {
    error = true;
  } else {
    const a = (params.l ** 2 - O2B_len ** 2 + d ** 2) / (2 * d);
    const h = Math.sqrt(Math.max(0, params.l ** 2 - a ** 2));
    
    const P2y = Ay + (a / d) * (O2y - Ay);
    const P2z = Az + (a / d) * (O2z - Az);

    const B1y = P2y - (h / d) * (O2z - Az);
    const B1z = P2z + (h / d) * (O2y - Ay);
    
    const B2y = P2y + (h / d) * (O2z - Az);
    const B2z = P2z - (h / d) * (O2y - Ay);

    if (prevB && prevB.y !== undefined && prevB.z !== undefined) {
      const dist1 = Math.hypot(B1y - prevB.y, B1z - prevB.z);
      const dist2 = Math.hypot(B2y - prevB.y, B2z - prevB.z);
      if (dist1 <= dist2) {
        By = B1y; Bz = B1z;
      } else {
        By = B2y; Bz = B2z;
      }
    } else {
      By = B1y; Bz = B1z; 
    }

    const thetaB = Math.atan2(Bz - O2z, By - O2y);
    const thetaC = thetaB - betaRad; 

    Cy = O2y + params.o2c * Math.cos(thetaC);
    Cz = O2z + params.o2c * Math.sin(thetaC);
  }

  return { Ay, Az, O2y, O2z, By, Bz, Cy, Cz, error };
};

// Mekanizmanın en alt (0 referans) konumundaki açıyı bulma (Sıfır Fazı)
export const findZeroPhase = (params: KinematicParams): number => {
  let minCz = Infinity;
  let minAngle = 0;
  const localPrevB: Point = { y: 0, z: 0 };
  
  for (let a = 0; a < 360; a += 1.0) { 
    const res = solveKinematics(a, params, localPrevB);
    if (!res.error) {
      localPrevB.y = res.By;
      localPrevB.z = res.Bz;
      if (res.Cz < minCz) {
        minCz = res.Cz;
        minAngle = a;
      }
    }
  }
  
  const startAngle = (minAngle - 2 + 360) % 360;
  const initRes = solveKinematics(startAngle, params);
  if (!initRes.error) {
    localPrevB.y = initRes.By;
    localPrevB.z = initRes.Bz;
  }
  
  for (let a = minAngle - 2; a < minAngle + 2; a += 0.1) {
    const angleNorm = (a + 360) % 360;
    const res = solveKinematics(angleNorm, params, localPrevB);
    if (!res.error) {
      localPrevB.y = res.By;
      localPrevB.z = res.Bz;
      if (res.Cz < minCz) {
        minCz = res.Cz;
        minAngle = angleNorm;
      }
    }
  }
  return minAngle;
};

// Ters Kinematik (IK) — ST kodu ile birebir uyumlu
export const solveInverseKinematics = (targetDepth: number, params: KinematicParams, zeroPhase: number): IKResult => {
  const sawRadius = params.D / 2;
  const targetCz = params.tableZ + targetDepth - sawRadius;
  
  const sinThetaC = (targetCz - params.dz) / params.o2c;
  if (Math.abs(sinThetaC) > 1) return { error: true, msg: "Fiziksel limit aşıldı!", targetVirtualAngle: 0, anglePhysical1: 0 };
  const thetaC = Math.PI - Math.asin(sinThetaC); 
  
  const alphaRad = (params.alpha * Math.PI) / 180;
  const O2B_len = Math.sqrt(params.o2c**2 + params.cb**2 - 2*params.o2c*params.cb*Math.cos(Math.PI - alphaRad));
  let betaRad = 0;
  if (O2B_len > 0) {
    betaRad = Math.acos(Math.max(-1, Math.min(1, (params.o2c**2 + O2B_len**2 - params.cb**2) / (2 * params.o2c * O2B_len))));
  }
  const thetaB = thetaC + betaRad;
  const By = params.dy + O2B_len * Math.cos(thetaB);
  const Bz = params.dz + O2B_len * Math.sin(thetaB);

  const distO1B = Math.sqrt(By**2 + Bz**2);
  if (distO1B > params.r + params.l || distO1B < Math.abs(params.r - params.l)) {
    return { error: true, msg: "Biyel kolu yetişemiyor!", targetVirtualAngle: 0, anglePhysical1: 0 };
  }

  const gamma = Math.acos(Math.max(-1, Math.min(1, (params.r**2 + distO1B**2 - params.l**2) / (2 * params.r * distO1B))));
  const phi = Math.atan2(Bz, By);
  
  const anglePhysical = ((phi - gamma) * 180 / Math.PI + 360) % 360;
  const targetVirtualAngle = (anglePhysical - zeroPhase + 360) % 360;

  return { error: false, targetVirtualAngle, anglePhysical1: anglePhysical };
};

// Kesim Penceresi: ahsap kalinlik/genislik ve testere capina gore
// testerenin ahsaba girdigi ve ciktigi motor acilarini bulur.
export const findCutWindow = (params: KinematicParams, zeroPhase: number): CutWindow => {
  const sawR = params.D / 2;
  const woodLeftY = params.fenceY - params.woodWidth;
  const woodTopZ = params.tableZ + params.woodThickness;

  // 0.1° adimla tara, kesim var/yok boolean array
  const step = 0.1;
  const len = Math.round(360 / step);
  const cutting: boolean[] = new Array(len);
  const prev: Point = { y: 0, z: 0 };

  for (let i = 0; i < len; i++) {
    const a = i * step;
    const res = solveKinematics(a, params, prev);
    if (!res.error) {
      prev.y = res.By; prev.z = res.Bz;
      const { Cy, Cz } = res;
      // Saw circle overlaps wood rectangle?
      const zOverlap = (Cz - sawR) < woodTopZ && (Cz + sawR) > params.tableZ;
      const yOverlap = (Cy - sawR) < params.fenceY && (Cy + sawR) > woodLeftY;
      cutting[i] = zOverlap && yOverlap;
    } else {
      cutting[i] = false;
    }
  }

  // Find entry/exit from booleans — detect rising/falling edges
  let entryIdx = -1, exitIdx = -1;
  for (let i = 1; i < len; i++) {
    if (!cutting[i - 1] && cutting[i] && entryIdx === -1) entryIdx = i;
    if (cutting[i - 1] && !cutting[i] && entryIdx !== -1 && exitIdx === -1) exitIdx = i;
  }
  // Wrap-around: if cutting continues past 360 into 0
  if (cutting[len - 1] && cutting[0]) {
    // find first gap
    let firstGap = -1;
    for (let i = 1; i < len && firstGap === -1; i++) {
      if (!cutting[i]) firstGap = i;
    }
    if (firstGap > 0) {
      exitIdx = firstGap;
      // entry is after the gap — find it
      for (let i = firstGap + 1; i < len; i++) {
        if (cutting[i]) { entryIdx = i; break; }
      }
    }
  }

  if (entryIdx === -1 || exitIdx === -1) {
    return { error: true, msg: "Ahsaba ulasilamiyor!", entryAngle: 0, exitAngle: 0, parkAngle: 0 };
  }

  const entryAngle = ((entryIdx * step) - zeroPhase + 360) % 360;
  const exitAngle  = ((exitIdx  * step) - zeroPhase + 360) % 360;

  // park = IK for -5mm (tableZ alti, bekleme)
  const parkRes = solveInverseKinematics(-5, params, zeroPhase);
  const parkAngle = parkRes.error ? 0 : parkRes.targetVirtualAngle;

  return { error: false, entryAngle, exitAngle, parkAngle };
};
