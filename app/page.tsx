"use client";

import React, { useState, useRef } from 'react';
import { Upload, Download, Trash2, ImagePlus, X, Columns } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface QueuedImage {
  id: string;
  url: string;
  width: number;
  height: number;
  file: File;
}

export default function Home() {
  const [queue, setQueue] = useState<QueuedImage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList | File[] | null) => {
    if (!files) return;
    
    const newImages: QueuedImage[] = [];
    
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.src = url;
      await new Promise((resolve) => {
        img.onload = resolve;
      });
      
      newImages.push({
        id: Math.random().toString(36).substring(7),
        url,
        width: img.naturalWidth,
        height: img.naturalHeight,
        file
      });
    }
    
    setQueue(prev => [...prev, ...newImages]);
  };

  const removeImage = (id: string) => {
    setQueue(prev => {
      const img = prev.find(i => i.id === id);
      if (img) URL.revokeObjectURL(img.url);
      return prev.filter(i => i.id !== id);
    });
  };

  const clearAll = () => {
    queue.forEach(img => URL.revokeObjectURL(img.url));
    setQueue([]);
  };

  const handleDownload = async () => {
    if (queue.length === 0) return;
    setIsGenerating(true);
    
    try {
      // Use the maximum width among all images as the target width
      const targetWidth = Math.max(...queue.map(img => img.width));
      
      // Calculate total height needed
      let totalHeight = 0;
      const imagesToDraw = queue.map(img => {
        const scale = targetWidth / img.width;
        const scaledHeight = img.height * scale;
        const y = totalHeight;
        totalHeight += scaledHeight;
        return { ...img, scaledHeight, y };
      });
      
      // Create offscreen canvas
      const canvas = document.createElement('canvas');
      canvas.width = targetWidth;
      canvas.height = totalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Unable to get canvas context');
      
      // Smooth scaling
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      
      // Draw images
      for (const item of imagesToDraw) {
        const img = new Image();
        img.src = item.url;
        await new Promise(resolve => { img.onload = resolve; });
        ctx.drawImage(img, 0, item.y, targetWidth, item.scaledHeight);
      }
      
      canvas.toBlob((blob) => {
        if (!blob) throw new Error('Failed to create blob');
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `拼一拼_${new Date().getTime()}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        setIsGenerating(false);
      }, 'image/png');
    } catch (e) {
      console.error(e);
      alert('拼接失败，可能是图片过大导致内存不足。');
      setIsGenerating(false);
    }
  };

  const moveUp = (index: number) => {
    if (index === 0) return;
    const newQueue = [...queue];
    const temp = newQueue[index - 1];
    newQueue[index - 1] = newQueue[index];
    newQueue[index] = temp;
    setQueue(newQueue);
  };

  const moveDown = (index: number) => {
    if (index === queue.length - 1) return;
    const newQueue = [...queue];
    const temp = newQueue[index + 1];
    newQueue[index + 1] = newQueue[index];
    newQueue[index] = temp;
    setQueue(newQueue);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-slate-200">
      <header className="fixed top-0 inset-x-0 z-10 bg-white/90 backdrop-blur-sm border-b border-slate-100 h-16">
        <div className="max-w-4xl mx-auto px-6 h-full flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-sm bg-black flex items-center justify-center text-white font-bold">
              拼
            </div>
            <h1 className="text-xl font-medium tracking-tight">拼一拼</h1>
          </div>
          {queue.length > 0 && (
            <div className="flex items-center gap-4">
              <span className="hidden sm:block text-sm text-slate-400 mr-2">拼接模式</span>
              <button
                onClick={clearAll}
                className="px-4 py-2 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors rounded-lg hover:bg-slate-100"
              >
                清空画板
              </button>
              <button
                onClick={handleDownload}
                disabled={isGenerating}
                className="px-6 py-2 bg-black hover:bg-slate-800 disabled:bg-slate-300 text-white font-medium rounded-full text-sm transition-all flex items-center gap-2"
              >
                {isGenerating ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    处理中...
                  </>
                ) : (
                  <>
                    <Download size={16} />
                    导出长图
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto pt-24 pb-20 px-6">
        {queue.length === 0 ? (
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleFiles(e.dataTransfer.files); }}
            className={`mt-12 group border border-dashed rounded-xl p-12 transition-all flex flex-col items-center justify-center min-h-[400px] cursor-pointer ${
              isDragging ? 'border-slate-800 bg-slate-50' : 'border-slate-300 hover:border-slate-400 hover:bg-slate-50/50 block bg-white'
            }`}
            onClick={() => fileInputRef.current?.click()}
          >
            <div className="w-14 h-14 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center mb-6 transition-transform">
              <Upload size={28} strokeWidth={1.5} />
            </div>
            <h2 className="text-lg font-medium mb-2">添加图片</h2>
            <p className="text-slate-400 text-sm text-center max-w-sm mb-8">
              无缝拼接，无白边。拖拽图片至此或点击上传。
            </p>
            <button className="bg-slate-50 border border-slate-200 px-6 py-2.5 rounded-lg font-medium text-sm text-slate-600 hover:bg-slate-100 transition-colors">
              选择本地文件
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <AnimatePresence>
              {queue.map((img, index) => (
                <motion.div
                  key={img.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden flex items-center gap-4 p-3 group"
                >
                  <div className="h-20 w-20 flex-shrink-0 bg-slate-50 rounded-lg overflow-hidden border border-slate-100/50">
                    <img src={img.url} alt="" className="w-full h-full object-cover" />
                  </div>
                  
                  <div className="flex-grow min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate" title={img.file.name}>
                      {img.file.name}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      {img.width} × {img.height}
                    </p>
                  </div>
                  
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity pr-2">
                    <div className="flex flex-col gap-1 mr-2">
                      <button 
                        onClick={() => moveUp(index)}
                        disabled={index === 0}
                        className="text-slate-400 hover:text-slate-900 disabled:opacity-30 disabled:hover:text-slate-400 p-1 transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
                        </svg>
                      </button>
                      <button 
                        onClick={() => moveDown(index)}
                        disabled={index === queue.length - 1}
                        className="text-slate-400 hover:text-slate-900 disabled:opacity-30 disabled:hover:text-slate-400 p-1 transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>
                    </div>

                    <button
                      onClick={() => removeImage(img.id)}
                      className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                      title="移除"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            <div
              className="mt-6 border-2 border-dashed border-slate-200 rounded-xl p-6 flex flex-col items-center justify-center hover:border-slate-400 hover:bg-slate-50 transition-colors cursor-pointer text-slate-500 hover:text-slate-700 bg-white"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); handleFiles(e.dataTransfer.files); }}
            >
              <svg className="w-6 h-6 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 5v14M5 12h14" />
              </svg>
              <span className="text-sm font-medium">继续添加图片...</span>
            </div>
          </div>
        )}
      </main>

      {/* Hidden file input */}
      <input
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        ref={fileInputRef}
        onChange={(e) => handleFiles(e.target.files)}
      />
    </div>
  );
}
