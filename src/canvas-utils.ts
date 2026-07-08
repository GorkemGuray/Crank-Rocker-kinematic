import { KinematicParams } from './types';

// Koordinat sistemi: Y = yanal (canvas'ta yatay), Z = düşey (canvas'ta dikey)
export const setupSharpCanvas = (canvas: HTMLCanvasElement, width: number, height: number): CanvasRenderingContext2D | null => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.scale(dpr, dpr);
  return ctx;
};

export const getFitLayout = (w: number, h: number, params: KinematicParams) => {
  const sawRadius = params.D / 2;
  const minY = -120;
  const maxY = Math.max(params.dy + sawRadius + 100, 450);
  const minZ = Math.min(-50, params.dz - 120, params.tableZ - 80);
  const maxZ = Math.max(params.dz + params.o2c + sawRadius + 100, 520);

  const spanY = maxY - minY;
  const spanZ = maxZ - minZ;

  const padding = 32;
  const scaleY = (w - padding * 2) / spanY;
  const scaleZ = (h - padding * 2) / spanZ;
  const scale = Math.min(scaleY, scaleZ, 1.1);

  const offsetY = padding - minY * scale;
  const offsetZ = h - padding + minZ * scale;

  return { scale, offsetY, offsetZ };
};
