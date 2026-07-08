import React, { useState, useEffect, useRef } from 'react';
import { KinematicParams, Point } from '../types';
import { solveKinematics } from '../kinematics';
import { setupSharpCanvas } from '../canvas-utils';

export const StrokeDiagramCanvas: React.FC<{ params: KinematicParams }> = ({ params }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [canvasWidth, setCanvasWidth] = useState(800);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        setCanvasWidth(Math.floor(entry.contentRect.width));
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Strok grafiği koordinat noktalarını hesapla
    const points: { angle: number; cy: number; cutDepth: number }[] = [];
    let minCy = Infinity;
    let maxCy = -Infinity;

    const localPrev: Point = { x: 0, y: 0 };
    for (let a = 0; a <= 360; a += 1) {
      const res = solveKinematics(a, params, localPrev);
      if (!res.error) {
        localPrev.x = res.Bx;
        localPrev.y = res.By;
        const cutDepth = res.Cy + params.D/2 - params.tableY;
        points.push({ angle: a, cy: res.Cy, cutDepth });
        if (res.Cy < minCy) minCy = res.Cy;
        if (res.Cy > maxCy) maxCy = res.Cy;
      }
    }

    const height = 300;
    const ctx = setupSharpCanvas(canvas, canvasWidth, height);
    if (!ctx) return;

    ctx.clearRect(0, 0, canvasWidth, height);

    // Padding değerleri
    const paddingLeft = 55;
    const paddingRight = 25;
    const paddingTop = 25;
    const paddingBottom = 35;

    const graphWidth = canvasWidth - paddingLeft - paddingRight;
    const graphHeight = height - paddingTop - paddingBottom;

    // Eksenleri Çiz
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(paddingLeft, paddingTop);
    ctx.lineTo(paddingLeft, height - paddingBottom);
    ctx.lineTo(canvasWidth - paddingRight, height - paddingBottom);
    ctx.stroke();

    // Metin Stilleri
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px Inter, system-ui';
    ctx.textAlign = 'center';
    
    // X Ekseni (Açı 0° - 360°)
    for (let val = 0; val <= 360; val += 60) {
      const px = paddingLeft + (val / 360) * graphWidth;
      ctx.fillText(`${val}°`, px, height - paddingBottom + 14);
      ctx.beginPath();
      ctx.moveTo(px, height - paddingBottom);
      ctx.lineTo(px, height - paddingBottom + 4);
      ctx.stroke();
    }

    // Y Ekseni (Derinlik / Yükseklik)
    const sawRadius = params.D / 2;
    const minDepth = minCy + sawRadius - params.tableY;
    const maxDepth = maxCy + sawRadius - params.tableY;
    
    const rangeMin = Math.min(0, minDepth - 5);
    const rangeMax = Math.max(maxDepth + 5, params.woodThickness + 5);
    const depthSpan = rangeMax - rangeMin;

    ctx.textAlign = 'right';
    const numTicks = 6;
    for (let i = 0; i <= numTicks; i++) {
      const d = rangeMin + (depthSpan / numTicks) * i;
      const py = height - paddingBottom - (i / numTicks) * graphHeight;
      ctx.fillText(`${Math.round(d)} mm`, paddingLeft - 8, py + 3);
      ctx.beginPath();
      ctx.moveTo(paddingLeft - 4, py);
      ctx.lineTo(paddingLeft, py);
      ctx.stroke();
    }

    // Ahşap Kalınlığı Çizgisi (Turuncu)
    const woodTopY = height - paddingBottom - ((params.woodThickness - rangeMin) / depthSpan) * graphHeight;
    if (woodTopY >= paddingTop && woodTopY <= height - paddingBottom) {
      ctx.strokeStyle = 'rgba(217, 119, 6, 0.4)';
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(paddingLeft, woodTopY);
      ctx.lineTo(canvasWidth - paddingRight, woodTopY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#d97706';
      ctx.textAlign = 'right';
      ctx.fillText('Ahşap Üst Sınırı', canvasWidth - paddingRight, woodTopY - 5);
    }

    // Sıfır Referans Çizgisi (Tabla)
    const tableTopY = height - paddingBottom - ((0 - rangeMin) / depthSpan) * graphHeight;
    if (tableTopY >= paddingTop && tableTopY <= height - paddingBottom) {
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(paddingLeft, tableTopY);
      ctx.lineTo(canvasWidth - paddingRight, tableTopY);
      ctx.stroke();
      ctx.fillStyle = '#b45309';
      ctx.textAlign = 'right';
      ctx.fillText('Tezgah Seviyesi (0mm)', canvasWidth - paddingRight, tableTopY - 5);
    }

    // Strok Eğrisini Çiz (Mavi)
    if (points.length > 0) {
      ctx.strokeStyle = '#6366f1';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      
      points.forEach((p, idx) => {
        const px = paddingLeft + (p.angle / 360) * graphWidth;
        const py = height - paddingBottom - ((p.cutDepth - rangeMin) / depthSpan) * graphHeight;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    // Grafik Başlığı
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 12px Inter, system-ui';
    ctx.textAlign = 'left';
    ctx.fillText('Testere Dalma Eğrisi / Açı Grafiği (Strok Diyagramı)', paddingLeft, paddingTop - 10);
  }, [params, canvasWidth]);

  return (
    <div ref={containerRef} className="w-full bg-slate-900/60 border border-slate-700/50 rounded-xl p-4 shadow-sm backdrop-blur-md">
      <canvas ref={canvasRef} className="w-full block" />
    </div>
  );
};
