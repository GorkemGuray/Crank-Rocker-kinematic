export interface KinematicParams {
  r: number;
  l: number;
  dx: number;
  dy: number;
  o2c: number;
  cb: number;
  alpha: number;
  D: number;
  tableY: number;
  woodThickness: number;
  woodWidth: number;
  fenceX: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface KinematicResult {
  Ax: number;
  Ay: number;
  O2x: number;
  O2y: number;
  Bx: number;
  By: number;
  Cx: number;
  Cy: number;
  error: boolean;
}

export interface IKResult {
  error: boolean;
  msg?: string;
  targetVirtualAngle: number;
  anglePhysical1: number;
}
