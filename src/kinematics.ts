import { KinematicParams, Point, KinematicResult, IKResult } from './types';

// Krank-sarkaç mekanizması kinematik çözücü
export const solveKinematics = (angleDeg: number, params: KinematicParams, prevB?: Point | null): KinematicResult => {
  const rad = (angleDeg * Math.PI) / 180;
  const alphaRad = (params.alpha * Math.PI) / 180;

  const Ax = params.r * Math.cos(rad);
  const Ay = params.r * Math.sin(rad);

  const O2x = params.dx;
  const O2y = params.dy;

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

  const d = Math.sqrt((O2x - Ax) ** 2 + (O2y - Ay) ** 2);
  let Bx = 0, By = 0, Cx = 0, Cy = 0, error = false;

  if (d < 0.001 || d > params.l + O2B_len || d < Math.abs(params.l - O2B_len)) {
    error = true;
  } else {
    const a = (params.l ** 2 - O2B_len ** 2 + d ** 2) / (2 * d);
    const h = Math.sqrt(Math.max(0, params.l ** 2 - a ** 2));
    
    const P2x = Ax + (a / d) * (O2x - Ax);
    const P2y = Ay + (a / d) * (O2y - Ay);

    const B1x = P2x - (h / d) * (O2y - Ay);
    const B1y = P2y + (h / d) * (O2x - Ax);
    
    const B2x = P2x + (h / d) * (O2y - Ay);
    const B2y = P2y - (h / d) * (O2x - Ax);

    if (prevB && prevB.x !== undefined && prevB.y !== undefined) {
      const dist1 = Math.hypot(B1x - prevB.x, B1y - prevB.y);
      const dist2 = Math.hypot(B2x - prevB.x, B2y - prevB.y);
      if (dist1 <= dist2) {
        Bx = B1x; By = B1y;
      } else {
        Bx = B2x; By = B2y;
      }
    } else {
      Bx = B1x; By = B1y; 
    }

    const thetaB = Math.atan2(By - O2y, Bx - O2x);
    const thetaC = thetaB - betaRad; 

    Cx = O2x + params.o2c * Math.cos(thetaC);
    Cy = O2y + params.o2c * Math.sin(thetaC);
  }

  return { Ax, Ay, O2x, O2y, Bx, By, Cx, Cy, error };
};

// Mekanizmanın en alt (0 referans) konumundaki açıyı bulma (Sıfır Fazı)
export const findZeroPhase = (params: KinematicParams): number => {
  let minCy = Infinity;
  let minAngle = 0;
  const localPrevB: Point = { x: 0, y: 0 };
  
  // Hız optimizasyonu için kaba tarama (1 derece adımlarla)
  for (let a = 0; a < 360; a += 1.0) { 
    const res = solveKinematics(a, params, localPrevB);
    if (!res.error) {
      localPrevB.x = res.Bx;
      localPrevB.y = res.By;
      if (res.Cy < minCy) {
        minCy = res.Cy;
        minAngle = a;
      }
    }
  }
  
  // Hassas arama öncesi localPrevB'yi başlangıç açısı için hesaplayıp güncelleyelim
  const startAngle = (minAngle - 2 + 360) % 360;
  const initRes = solveKinematics(startAngle, params);
  if (!initRes.error) {
    localPrevB.x = initRes.Bx;
    localPrevB.y = initRes.By;
  }
  
  // Hassas arama (0.1 derece adımlarla)
  for (let a = minAngle - 2; a < minAngle + 2; a += 0.1) {
    const angleNorm = (a + 360) % 360;
    const res = solveKinematics(angleNorm, params, localPrevB);
    if (!res.error) {
      localPrevB.x = res.Bx;
      localPrevB.y = res.By;
      if (res.Cy < minCy) {
        minCy = res.Cy;
        minAngle = angleNorm;
      }
    }
  }
  return minAngle;
};

// Ters Kinematik (IK) Hesaplayıcı
export const solveInverseKinematics = (targetDepth: number, params: KinematicParams, zeroPhase: number): IKResult => {
  const sawRadius = params.D / 2;
  const targetCy = params.tableY + targetDepth - sawRadius;
  
  const sinThetaC = (targetCy - params.dy) / params.o2c;
  if (Math.abs(sinThetaC) > 1) return { error: true, msg: "Fiziksel limit aşıldı!", targetVirtualAngle: 0, anglePhysical1: 0 };
  const thetaC = Math.PI - Math.asin(sinThetaC); 
  
  const alphaRad = (params.alpha * Math.PI) / 180;
  const O2B_len = Math.sqrt(params.o2c**2 + params.cb**2 - 2*params.o2c*params.cb*Math.cos(Math.PI - alphaRad));
  let betaRad = 0;
  if (O2B_len > 0) {
    betaRad = Math.acos(Math.max(-1, Math.min(1, (params.o2c**2 + O2B_len**2 - params.cb**2) / (2 * params.o2c * O2B_len))));
  }
  const thetaB = thetaC + betaRad;
  const Bx = params.dx + O2B_len * Math.cos(thetaB);
  const By = params.dy + O2B_len * Math.sin(thetaB);

  const distO1B = Math.sqrt(Bx**2 + By**2);
  if (distO1B > params.r + params.l || distO1B < Math.abs(params.r - params.l)) {
    return { error: true, msg: "Biyel kolu yetişemiyor!", targetVirtualAngle: 0, anglePhysical1: 0 };
  }

  const gamma = Math.acos(Math.max(-1, Math.min(1, (params.r**2 + distO1B**2 - params.l**2) / (2 * params.r * distO1B))));
  const phi = Math.atan2(By, Bx);
  
  const anglePhysical1 = ((phi - gamma) * 180 / Math.PI + 360) % 360;
  
  const valRes = solveKinematics(anglePhysical1, params, {x: Bx, y: By});
  
  const relativeTolerance = Math.max(0.1, params.r * 0.002);
  if (valRes.error || Math.abs(valRes.Cy - targetCy) > relativeTolerance) {
     return { error: true, msg: "IK doğrulama hatası (Tolerans dışı)!", targetVirtualAngle: 0, anglePhysical1: 0 };
  }

  const targetVirtualAngle = (anglePhysical1 - zeroPhase + 360) % 360;
  return { error: false, targetVirtualAngle, anglePhysical1 };
};
