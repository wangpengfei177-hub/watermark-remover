
import React, { useState, useRef, useEffect } from 'react';
import { AppState } from './types';
import CanvasEditor, { CanvasEditorHandle } from './components/CanvasEditor';
import Toolbar from './components/Toolbar';
import { removeWatermark } from './services/geminiService';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [resultImageSrc, setResultImageSrc] = useState<string | null>(null);
  const [brushSize, setBrushSize] = useState(25);
  const [historyLength, setHistoryLength] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  const editorRef = useRef<CanvasEditorHandle>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Clean up object URLs to avoid memory leaks
  useEffect(() => {
    return () => {
      if (imageSrc && imageSrc.startsWith('blob:')) {
        URL.revokeObjectURL(imageSrc);
      }
      if (resultImageSrc && resultImageSrc.startsWith('blob:')) {
        URL.revokeObjectURL(resultImageSrc);
      }
    };
  }, [imageSrc, resultImageSrc]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';

    if (file) {
      const MAX_SIZE = 20 * 1024 * 1024; 
      if (file.size > MAX_SIZE) {
        setErrorMsg('图片过大，请上传 20MB 以内的图片。');
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
         if (imageSrc && imageSrc.startsWith('blob:')) URL.revokeObjectURL(imageSrc);
         setImageSrc(objectUrl);
         setAppState(AppState.READY);
         setResultImageSrc(null);
         setErrorMsg(null);
         setHistoryLength(0);
      };
      img.onerror = () => {
         URL.revokeObjectURL(objectUrl);
         setErrorMsg('图片解析失败，请检查文件格式。');
      };
      img.src = objectUrl;
    }
  };

  const getProcessedBase64 = async (url: string): Promise<string> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_DIM = 1024; 
        let width = img.width;
        let height = img.height;

        if (width > MAX_DIM || height > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
          width *= ratio;
          height *= ratio;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error("Canvas context error"));
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = reject;
      img.src = url;
    });
  };

  const handleProcess = async () => {
    if (!imageSrc || !editorRef.current) return;
    
    setAppState(AppState.PROCESSING);
    setErrorMsg(null);

    try {
      const originalBase64 = await getProcessedBase64(imageSrc);
      const maskDataUrl = editorRef.current.getMaskDataUrl();

      const processedImage = await removeWatermark(originalBase64, maskDataUrl);
      
      setResultImageSrc(processedImage);
      setAppState(AppState.DONE);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "由于网络或模型策略原因，操作未能完成。");
      setAppState(AppState.ERROR);
    }
  };

  const handleUndo = () => editorRef.current?.undo();
  const handleReset = () => {
    if (resultImageSrc) {
        setResultImageSrc(null);
        setAppState(AppState.READY);
    } else {
        editorRef.current?.reset();
    }
  };
  const handleDownload = () => {
    if (!resultImageSrc) return;
    const link = document.createElement('a');
    link.href = resultImageSrc;
    link.download = 'ai-remover-clean.png';
    link.click();
  };
  const triggerFileUpload = () => fileInputRef.current?.click();

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans overflow-hidden">
      <header className="p-4 border-b border-slate-800 flex justify-between items-center bg-slate-900/50 backdrop-blur-sm sticky top-0 z-40">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </div>
          <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-emerald-400">
            AI 智能去水印
          </h1>
        </div>
        
        {appState !== AppState.IDLE && (
          <div className="hidden md:block text-slate-400 text-sm">
            {resultImageSrc ? '拖动滑块对比效果' : '涂抹想要移除的部分'}
          </div>
        )}
      </header>

      {/* pb-32 确保底部有足够空间给 Toolbar */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 pb-32 relative overflow-auto">
        {appState === AppState.IDLE ? (
          <div 
            onClick={triggerFileUpload}
            className="w-full max-w-2xl aspect-video border-2 border-dashed border-slate-700 rounded-3xl flex flex-col items-center justify-center gap-4 hover:border-blue-500 hover:bg-blue-500/5 transition-all cursor-pointer group"
          >
            <div className="w-16 h-16 bg-slate-800 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400 group-hover:text-blue-400"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
            </div>
            <div className="text-center">
              <p className="text-lg font-medium text-slate-200">点击上传图片</p>
              <p className="text-sm text-slate-500 mt-1">支持 JPG, PNG (最大 20MB)</p>
            </div>
          </div>
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            {imageSrc && (
              <CanvasEditor
                ref={editorRef}
                imageSrc={imageSrc}
                brushSize={brushSize}
                onHistoryChange={setHistoryLength}
                resultImageSrc={resultImageSrc}
              />
            )}
          </div>
        )}

        {errorMsg && (
          <div className="fixed top-20 left-1/2 -translate-x-1/2 bg-red-500/90 border border-red-400 text-white px-4 py-2 rounded-xl text-sm flex items-center gap-2 backdrop-blur-md z-[60] shadow-2xl animate-in fade-in zoom-in slide-in-from-top-4 duration-300">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <span className="font-medium">{errorMsg}</span>
            <button onClick={() => setErrorMsg(null)} className="ml-2 hover:bg-white/20 p-1 rounded transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
            </button>
          </div>
        )}

        {appState === AppState.PROCESSING && (
           <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-[55] flex items-center justify-center">
              <div className="bg-slate-800 border border-slate-700 p-6 rounded-2xl shadow-2xl flex flex-col items-center gap-4">
                <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-blue-400 font-medium animate-pulse">AI 正在处理图片...</p>
              </div>
           </div>
        )}
      </main>

      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileSelect} 
        accept="image/*" 
        className="hidden" 
      />

      {appState !== AppState.IDLE && (
        <Toolbar 
          appState={appState}
          brushSize={brushSize}
          setBrushSize={setBrushSize}
          onUndo={handleUndo}
          onReset={handleReset}
          onProcess={handleProcess}
          hasHistory={historyLength > 0}
          onDownload={handleDownload}
          hasResult={!!resultImageSrc}
          onUploadClick={triggerFileUpload}
        />
      )}
    </div>
  );
};

export default App;
