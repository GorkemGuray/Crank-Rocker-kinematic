import { KinematicParams } from './types';

// High-DPI ekranlar için Canvas'ı keskinleştirme yardımcısı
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

// Mekanizmayı ekrana sığdırmak için dinamik ölçek ve ofset hesabı (Auto-Fit)
export const getFitLayout = (w: number, h: number, params: KinematicParams) => {
  const sawRadius = params.D / 2;
  const minX = -120;
  const maxX = Math.max(params.dx + sawRadius + 100, 450);
  const minY = Math.min(-50, params.dy - 120, params.tableY - 80);
  const maxY = Math.max(params.dy + params.o2c + sawRadius + 100, 520);

  const spanX = maxX - minX;
  const spanY = maxY - minY;

  const padding = 32;
  const scaleX = (w - padding * 2) / spanX;
  const scaleY = (h - padding * 2) / spanY;
  const scale = Math.min(scaleX, scaleY, 1.1);

  const offsetX = padding - minX * scale;
  const offsetY = h - padding + minY * scale;

  return { scale, offsetX, offsetY };
};
