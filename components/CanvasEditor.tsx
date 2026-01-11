
import React, { useRef, useEffect, useState, useCallback, useImperativeHandle, forwardRef } from 'react';
import { Stroke, Point, DrawingSize } from '../types';

interface CanvasEditorProps {
  imageSrc: string;
  brushSize: number;
  onHistoryChange: (historyLength: number) => void;
  resultImageSrc: string | null;
}

export interface CanvasEditorHandle {
  undo: () => void;
  reset: () => void;
  getMaskDataUrl: () => string;
}

const CanvasEditor = forwardRef<CanvasEditorHandle, CanvasEditorProps>(({ 
  imageSrc, 
  brushSize, 
  onHistoryChange,
  resultImageSrc 
}, ref) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null);
  
  const [size, setSize] = useState<DrawingSize>({ width: 0, height: 0 });
  const [originalSize, setOriginalSize] = useState<DrawingSize>({ width: 0, height: 0 });
  const [scale, setScale] = useState(1);
  const [history, setHistory] = useState<Stroke[]>([]);
  const [currentStroke, setCurrentStroke] = useState<Stroke | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);

  const [sliderPosition, setSliderPosition] = useState(50);
  const [isResizing, setIsResizing] = useState(false);

  useEffect(() => {
    if (resultImageSrc) setSliderPosition(50);
  }, [resultImageSrc]);

  useEffect(() => {
    if (!imageSrc) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = imageSrc;
    img.onload = () => {
      setOriginalSize({ width: img.width, height: img.height });
      setLoadedImage(img);
      
      const horizontalPadding = 48;
      // 增大垂直 Padding (从 240 增加到 280)，确保给底部 Toolbar 留出充足空间
      const verticalPadding = 280; 
      const maxWidth = window.innerWidth - horizontalPadding;
      const maxHeight = window.innerHeight - verticalPadding;
      
      let newWidth = img.width;
      let newHeight = img.height;
      let newScale = 1;

      if (newWidth > maxWidth || newHeight > maxHeight) {
        const ratio = Math.min(maxWidth / newWidth, maxHeight / newHeight);
        newWidth = newWidth * ratio;
        newHeight = newHeight * ratio;
        newScale = ratio;
      }

      setSize({ width: newWidth, height: newHeight });
      setScale(newScale);
      
      setHistory([]);
      onHistoryChange(0);
    };
  }, [imageSrc, onHistoryChange]);

  useEffect(() => {
    if (!loadedImage || !size.width || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = size.width;
    canvas.height = size.height;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(loadedImage, 0, 0, size.width, size.height);

    if (maskCanvasRef.current) {
      maskCanvasRef.current.width = size.width;
      maskCanvasRef.current.height = size.height;
    }
  }, [size, loadedImage]);

  const redrawMask = useCallback(() => {
    const ctx = maskCanvasRef.current?.getContext('2d');
    if (!ctx || !size.width) return;

    ctx.clearRect(0, 0, size.width, size.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255, 50, 50, 0.5)';
    ctx.fillStyle = 'rgba(255, 50, 50, 0.5)';

    const drawStroke = (stroke: Stroke) => {
      if (stroke.points.length === 0) return;
      ctx.lineWidth = stroke.size; 
      ctx.beginPath();
      if (stroke.points.length === 1) {
        ctx.arc(stroke.points[0].x, stroke.points[0].y, stroke.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
        }
        ctx.stroke();
      }
    };

    history.forEach(drawStroke);
    if (currentStroke) drawStroke(currentStroke);
  }, [history, currentStroke, size]);

  useEffect(() => {
    redrawMask();
  }, [redrawMask]);

  const getCoordinates = (e: React.MouseEvent | React.TouchEvent): Point | null => {
    if (!maskCanvasRef.current) return null;
    const rect = maskCanvasRef.current.getBoundingClientRect();
    let clientX, clientY;
    if ('touches' in e) {
      if (e.touches.length === 0) return null;
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const handleStart = (e: React.MouseEvent | React.TouchEvent) => {
    if (resultImageSrc) return; 
    const point = getCoordinates(e);
    if (!point) return;
    setIsDrawing(true);
    setCurrentStroke({ points: [point], size: brushSize });
  };

  const handleMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !currentStroke || resultImageSrc) return;
    const point = getCoordinates(e);
    if (!point) return;
    setCurrentStroke(prev => {
      if (!prev) return null;
      return { ...prev, points: [...prev.points, point] };
    });
  };

  const handleEnd = () => {
    if (!isDrawing || !currentStroke) return;
    setIsDrawing(false);
    const newHistory = [...history, currentStroke];
    setHistory(newHistory);
    onHistoryChange(newHistory.length);
    setCurrentStroke(null);
  };

  useImperativeHandle(ref, () => ({
    undo: () => {
      if (history.length > 0) {
        const newHistory = history.slice(0, -1);
        setHistory(newHistory);
        onHistoryChange(newHistory.length);
      }
    },
    reset: () => {
      setHistory([]);
      onHistoryChange(0);
    },
    getMaskDataUrl: () => {
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = originalSize.width;
      tempCanvas.height = originalSize.height;
      const ctx = tempCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, originalSize.width, originalSize.height);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#FFFFFF';
        ctx.fillStyle = '#FFFFFF';
        const s = 1 / scale;
        ctx.scale(s, s);
        history.forEach(stroke => {
          if (stroke.points.length === 0) return;
          ctx.lineWidth = stroke.size;
          ctx.beginPath();
          if (stroke.points.length === 1) {
             ctx.arc(stroke.points[0].x, stroke.points[0].y, stroke.size / 2, 0, Math.PI * 2);
             ctx.fill();
          } else {
            ctx.moveTo(stroke.points[0].x, stroke.points[0].y);
            for (let i = 1; i < stroke.points.length; i++) {
              ctx.lineTo(stroke.points[i].x, stroke.points[i].y);
            }
            ctx.stroke();
          }
        });
      }
      return tempCanvas.toDataURL('image/png');
    }
  }));

  const handleSliderMove = useCallback((clientX: number) => {
    if (!containerRef.current || !size.width) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const pos = Math.max(0, Math.min(100, (x / size.width) * 100));
    setSliderPosition(pos);
  }, [size.width]);

  useEffect(() => {
    const handleWindowMove = (e: MouseEvent | TouchEvent) => {
      if (!isResizing) return;
      let clientX = 'touches' in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
      handleSliderMove(clientX);
    };
    const handleWindowUp = () => setIsResizing(false);
    if (isResizing) {
      window.addEventListener('mousemove', handleWindowMove);
      window.addEventListener('touchmove', handleWindowMove);
      window.addEventListener('mouseup', handleWindowUp);
      window.addEventListener('touchend', handleWindowUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleWindowMove);
      window.removeEventListener('touchmove', handleWindowMove);
      window.removeEventListener('mouseup', handleWindowUp);
      window.removeEventListener('touchend', handleWindowUp);
    };
  }, [isResizing, handleSliderMove]);

  const [cursorPos, setCursorPos] = useState<Point | null>(null);
  const handleCursorMove = (e: React.MouseEvent) => setCursorPos(getCoordinates(e));
  const handleCursorLeave = () => setCursorPos(null);

  if (!size.width || !size.height) return null;

  return (
    <div 
      ref={containerRef}
      className="relative shadow-2xl rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 select-none"
      style={{ width: size.width, height: size.height }}
    >
      {resultImageSrc ? (
        <div className="absolute inset-0 z-20 overflow-hidden group">
          <img src={imageSrc} alt="Original" className="absolute top-0 left-0 w-full h-full object-contain" draggable={false} />
          <div className="absolute top-4 right-4 bg-black/60 text-white text-[10px] px-2 py-1 rounded backdrop-blur-sm pointer-events-none uppercase tracking-wider">原图</div>
          <div className="absolute top-0 left-0 h-full overflow-hidden border-r-2 border-white/80 shadow-[2px_0_10px_rgba(0,0,0,0.3)]" style={{ width: `${sliderPosition}%` }}>
            <img src={resultImageSrc} alt="Result" className="absolute top-0 left-0 max-w-none h-full object-contain" style={{ width: size.width }} draggable={false} />
            <div className="absolute top-4 left-4 bg-blue-600/80 text-white text-[10px] px-2 py-1 rounded backdrop-blur-sm pointer-events-none uppercase tracking-wider font-bold">已去水印</div>
          </div>
          <div className="absolute top-0 bottom-0 w-10 -ml-5 cursor-ew-resize z-30 flex items-center justify-center outline-none group/handle" style={{ left: `${sliderPosition}%` }} onMouseDown={(e) => { e.preventDefault(); setIsResizing(true); }} onTouchStart={() => setIsResizing(true)}>
            <div className="absolute top-0 bottom-0 w-0.5 bg-white pointer-events-none shadow-[0_0_10px_rgba(0,0,0,0.5)]"></div>
            <div className="w-8 h-8 bg-white rounded-full shadow-lg flex items-center justify-center text-slate-600 transform transition-transform group-hover/handle:scale-110 active:scale-95">
               <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m11 17-5-5 5-5"/><path d="m13 17 5-5-5-5"/></svg>
            </div>
          </div>
        </div>
      ) : (
        <>
            <canvas ref={canvasRef} className="absolute top-0 left-0 z-0" />
            <canvas ref={maskCanvasRef} className="absolute top-0 left-0 z-10 cursor-none touch-none" onMouseDown={handleStart} onMouseMove={(e) => { handleMove(e); handleCursorMove(e); }} onMouseUp={handleEnd} onMouseLeave={() => { handleEnd(); handleCursorLeave(); }} onTouchStart={handleStart} onTouchMove={handleMove} onTouchEnd={handleEnd} />
            {cursorPos && !isDrawing && (
                <div className="pointer-events-none absolute border-2 border-white rounded-full z-50 bg-red-500/10 mix-blend-difference" style={{ width: brushSize, height: brushSize, left: cursorPos.x - brushSize / 2, top: cursorPos.y - brushSize / 2, boxShadow: '0 0 4px rgba(0,0,0,0.5)' }} />
            )}
        </>
      )}
    </div>
  );
});

export default CanvasEditor;
