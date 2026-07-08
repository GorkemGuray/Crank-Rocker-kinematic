import React, { useState, useEffect, useRef } from 'react';
import { KinematicParams } from '../types';
import { solveKinematics } from '../kinematics';
import { setupSharpCanvas, getFitLayout } from '../canvas-utils';

export const BlueprintCanvas: React.FC<{ params: KinematicParams }> = ({ params }) => {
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
    const ctx = setupSharpCanvas(canvas, canvasWidth, 480);
    if (!ctx) return;

    ctx.clearRect(0, 0, canvasWidth, 480);
    const { scale, offsetX, offsetY } = getFitLayout(canvasWidth, 480, params);
    
    const sx = (x: number) => offsetX + x * scale;
    const sy = (y: number) => offsetY - y * scale; 

    const staticPos = solveKinematics(45, params);
    
    const drawLine = (x1: number, y1: number, x2: number, y2: number, color = '#475569', width = 2, dash: number[] = []) => {
      ctx.beginPath();
      ctx.setLineDash(dash);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.moveTo(sx(x1), sy(y1));
      ctx.lineTo(sx(x2), sy(y2));
      ctx.stroke();
      ctx.setLineDash([]);
    };

    const drawPoint = (x: number, y: number, label: string, color = '#f43f5e') => {
      ctx.beginPath();
      ctx.arc(sx(x), sy(y), 5, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 12px Inter, system-ui';
      ctx.fillText(label, sx(x) + 8, sy(y) - 8);
    };

    const drawDimension = (x1: number, y1: number, x2: number, y2: number, text: string, offset: { x: number, y: number }) => {
      const cx = (x1 + x2) / 2;
      const cy = (y1 + y2) / 2;
      ctx.fillStyle = '#818cf8';
      ctx.font = '10px Inter, system-ui';
      ctx.fillText(text, sx(cx) + offset.x, sy(cy) + offset.y);
    };

    // Referans Eksenler
    drawLine(-100, 0, params.dx + 150, 0, '#334155', 1, [4, 4]);
    
    // Bağlantı Kolları
    drawLine(0, 0, staticPos.Ax, staticPos.Ay, '#34d399', 3);
    drawDimension(0, 0, staticPos.Ax, staticPos.Ay, `r = ${params.r}mm`, {x: -30, y: -8});
    
    drawLine(staticPos.Ax, staticPos.Ay, staticPos.Bx, staticPos.By, '#fbbf24', 3);
    drawDimension(staticPos.Ax, staticPos.Ay, staticPos.Bx, staticPos.By, `l = ${params.l}mm`, {x: 0, y: -12});
    
    drawLine(staticPos.O2x, staticPos.O2y, staticPos.Cx, staticPos.Cy, '#fb923c', 4);
    drawDimension(staticPos.O2x, staticPos.O2y, staticPos.Cx, staticPos.Cy, `O2C = ${params.o2c}mm`, {x: 15, y: 0});
    
    drawLine(staticPos.Cx, staticPos.Cy, staticPos.Bx, staticPos.By, '#f87171', 4);
    if(params.cb > 0) {
      drawDimension(staticPos.Cx, staticPos.Cy, staticPos.Bx, staticPos.By, `CB = ${params.cb}mm`, {x: 10, y: -8});
    }

    // Yatay Mesafe dx Ölçüsü
    const baseLineY = Math.min(0, params.dy) - 30;
    drawLine(0, baseLineY, params.dx, baseLineY, '#94a3b8', 1);
    drawDimension(0, baseLineY, params.dx, baseLineY, `dx = ${params.dx}mm`, {x: -30, y: -8});
    drawLine(0, 0, 0, baseLineY - 5, '#475569', 1, [2,2]);
    drawLine(params.dx, params.dy, params.dx, baseLineY - 5, '#475569', 1, [2,2]);

    // Dikey Mesafe dy Ölçüsü
    if (params.dy !== 0) {
      const offsetDx = params.dx + 30; 
      drawLine(offsetDx, 0, offsetDx, params.dy, '#94a3b8', 1);
      drawDimension(offsetDx, 0, offsetDx, params.dy, `dy = ${params.dy}mm`, {x: 8, y: 0});
      drawLine(0, 0, offsetDx + 5, 0, '#475569', 1, [2,2]); 
      drawLine(params.dx, params.dy, offsetDx + 5, params.dy, '#475569', 1, [2,2]); 
    }

    // Kesim Tablası
    drawLine(-50, params.tableY, params.dx + 100, params.tableY, '#b45309', 2, [8, 4]);
    drawDimension(0, params.tableY, 150, params.tableY, `Tabla = ${params.tableY}mm`, {x: 0, y: -8});

    // Testere Gövdesi
    ctx.beginPath();
    ctx.arc(sx(staticPos.Cx), sy(staticPos.Cy), params.D/2 * scale, 0, 2 * Math.PI);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.2)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    drawDimension(staticPos.Cx, staticPos.Cy, staticPos.Cx + params.D/2, staticPos.Cy, `D=${params.D}`, {x: 10, y: 12});

    // Joint Noktaları
    drawPoint(0, 0, 'O1');
    drawPoint(staticPos.O2x, staticPos.O2y, 'O2');
    drawPoint(staticPos.Ax, staticPos.Ay, 'A');
    drawPoint(staticPos.Bx, staticPos.By, 'B');
    drawPoint(staticPos.Cx, staticPos.Cy, 'C');
  }, [params, canvasWidth]);

  return (
    <div ref={containerRef} className="w-full bg-slate-900/60 border border-slate-700/50 rounded-xl p-4 overflow-hidden backdrop-blur-md">
      <canvas ref={canvasRef} className="mx-auto block" />
    </div>
  );
};
