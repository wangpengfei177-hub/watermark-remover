
import React from 'react';
import { AppState } from '../types';

interface ToolbarProps {
  appState: AppState;
  brushSize: number;
  setBrushSize: (size: number) => void;
  onUndo: () => void;
  onReset: () => void;
  onProcess: () => void;
  hasHistory: boolean;
  onDownload: () => void;
  hasResult: boolean;
  onUploadClick: () => void;
}

const Toolbar: React.FC<ToolbarProps> = ({
  appState,
  brushSize,
  setBrushSize,
  onUndo,
  onReset,
  onProcess,
  hasHistory,
  onDownload,
  hasResult,
  onUploadClick
}) => {
  const isProcessing = appState === AppState.PROCESSING;

  return (
    <div className="fixed bottom-6 left-1/2 transform -translate-x-1/2 bg-slate-800/95 backdrop-blur-md border border-slate-700/50 px-5 py-3 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex items-center gap-5 z-50 transition-all">
      
      {/* Upload Button */}
      <button
        onClick={onUploadClick}
        disabled={isProcessing}
        className="flex flex-col items-center gap-1 text-slate-400 hover:text-white transition-colors disabled:opacity-50"
        title="更换图片"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        <span className="text-[10px] font-medium">更换图片</span>
      </button>

      <div className="w-px h-6 bg-slate-700" />

      {/* Brush Size Slider */}
      <div className="flex flex-col items-center gap-1 min-w-[120px]">
        <div className="flex justify-between w-full text-[10px] text-slate-500 font-bold uppercase tracking-tighter">
          <span>细</span>
          <span className="text-slate-300">{brushSize}px</span>
          <span>粗</span>
        </div>
        <input
          type="range"
          min="5"
          max="80"
          value={brushSize}
          onChange={(e) => setBrushSize(parseInt(e.target.value))}
          disabled={isProcessing || hasResult}
          className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500 disabled:opacity-50"
        />
      </div>

      <div className="w-px h-6 bg-slate-700" />

      {/* Undo Button */}
      <button
        onClick={onUndo}
        disabled={!hasHistory || isProcessing || hasResult}
        className="flex flex-col items-center gap-1 text-slate-400 hover:text-white transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>
        <span className="text-[10px] font-medium">撤销</span>
      </button>

      {/* Reset Button */}
      <button
        onClick={onReset}
        disabled={(!hasHistory && !hasResult) || isProcessing}
        className="flex flex-col items-center gap-1 text-slate-400 hover:text-red-400 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
        <span className="text-[10px] font-medium">{hasResult ? '重置' : '重画'}</span>
      </button>

      <div className="w-px h-6 bg-slate-700" />

      {/* Action Button */}
      {!hasResult ? (
        <button
          onClick={onProcess}
          disabled={!hasHistory || isProcessing}
          className={`
            px-5 py-2 rounded-xl font-bold text-xs transition-all shadow-lg
            ${!hasHistory || isProcessing 
              ? 'bg-slate-700 text-slate-500 cursor-not-allowed' 
              : 'bg-blue-600 hover:bg-blue-500 text-white hover:shadow-blue-500/40 active:scale-95'}
          `}
        >
          {isProcessing ? '处理中...' : '开始去水印'}
        </button>
      ) : (
        <button
          onClick={onDownload}
          className="px-5 py-2 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-lg hover:shadow-emerald-500/40 flex items-center gap-2 active:scale-95"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          保存图片
        </button>
      )}
    </div>
  );
};

export default Toolbar;
