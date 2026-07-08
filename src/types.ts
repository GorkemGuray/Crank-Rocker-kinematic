export interface KinematicParams {
  r: number;
  l: number;
  dy: number;   // O₂ Y-offset (lateral)
  dz: number;   // O₂ Z-offset (vertical)
  o2c: number;
  cb: number;
  alpha: number;
  D: number;
  tableZ: number;
  woodThickness: number;
  woodWidth: number;
  fenceY: number; // fence lateral (Y) position
}

export interface Point {
  y: number;
  z: number;
}

export interface KinematicResult {
  Ay: number;
  Az: number;
  O2y: number;
  O2z: number;
  By: number;
  Bz: number;
  Cy: number;
  Cz: number;
  error: boolean;
}

export interface IKResult {
  error: boolean;
  msg?: string;
  targetVirtualAngle: number;
  anglePhysical1: number;
}

export interface CutWindow {
  error: boolean;
  msg?: string;
  entryAngle: number;   // testerenin ahsaba ilk girdigi motor acisi [°]
  exitAngle: number;    // testerenin ahsabi terk ettigi motor acisi [°]
  parkAngle: number;    // bekleme konumu motor acisi (default -5mm) [°]
}
