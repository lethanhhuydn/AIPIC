/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import { 
  Upload, 
  Camera, 
  Sparkles, 
  RefreshCw, 
  Download, 
  ChevronRight, 
  ChevronLeft,
  Settings2,
  Image as ImageIcon,
  AlertCircle,
  CheckCircle2,
  Key,
  History,
  Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { GoogleGenAI } from "@google/genai";
import { PRESETS, CAMERA_ANGLES, FRAMING, COLOR_THEMES, LIGHTING } from './constants';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface GeneratedImage {
  url: string;
  base64: string;
  id: string;
  timestamp: number;
  preset: string;
}

export default function App() {
  const [image, setImage] = useState<string | null>(null);
  const [selectedPreset, setSelectedPreset] = useState(PRESETS[0].id);
  const [selectedAngle, setSelectedAngle] = useState(CAMERA_ANGLES[0].id);
  const [selectedFraming, setSelectedFraming] = useState(FRAMING[1].id);
  const [selectedTheme, setSelectedTheme] = useState(COLOR_THEMES[0].id);
  const [selectedLighting, setSelectedLighting] = useState(LIGHTING[0].id);
  const [intensity, setIntensity] = useState(50);
  const [customPrompt, setCustomPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [results, setResults] = useState<GeneratedImage[]>([]);
  const [history, setHistory] = useState<GeneratedImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [showHistory, setShowHistory] = useState(false);

  // Load history from localStorage
  useEffect(() => {
    const savedHistory = localStorage.getItem('ai_outfit_history');
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error("Failed to parse history", e);
      }
    }
  }, []);

  // Save history to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('ai_outfit_history', JSON.stringify(history));
    } catch (e) {
      console.error("Failed to save history to localStorage", e);
      // If quota exceeded, remove oldest items and try again
      if (history.length > 5) {
        setHistory(prev => prev.slice(0, prev.length - 5));
      }
    }
  }, [history]);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        setImage(reader.result as string);
        setStep(2);
      };
      reader.readAsDataURL(file);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/jpeg': ['.jpeg', '.jpg'], 'image/png': ['.png'] },
    multiple: false
  } as any);

  const generateImages = async () => {
    if (!image) return;
    setIsGenerating(true);
    setError(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || process.env.GEMINI_API_KEY });
      
      const preset = PRESETS.find(p => p.id === selectedPreset);
      const angle = CAMERA_ANGLES.find(a => a.id === selectedAngle);
      const framing = FRAMING.find(f => f.id === selectedFraming);
      const theme = COLOR_THEMES.find(t => t.id === selectedTheme);
      const lighting = LIGHTING.find(l => l.id === selectedLighting);

      const systemInstruction = `Giữ nguyên danh tính người trong ảnh: hình dáng khuôn mặt, tỉ lệ mắt–mũi–miệng, màu da tự nhiên, đặc điểm nhận dạng. Không đổi giới tính, không đổi tuổi, không làm biến dạng. Không tạo người khác.`;
      
      const prompt = `Chỉnh ảnh từ ảnh gốc đã tải lên. Giữ nguyên khuôn mặt và các đặc điểm nhận dạng.
Chỉ thay đổi: trang phục, phối màu, bối cảnh, ánh sáng theo phong cách: ${preset?.name} (${preset?.description}).
Góc máy: ${angle?.name}, khung hình: ${framing?.name}.
Bối cảnh: ${preset?.description}.
Tông màu: ${theme?.name}.
Ánh sáng: ${lighting?.name}.
Mức thay đổi trang phục: ${intensity > 70 ? 'mạnh' : intensity > 30 ? 'vừa' : 'nhẹ'}.
Yêu cầu chất lượng: ảnh chân thực, chi tiết cao, da tự nhiên, không artefacts, không méo mặt, không thêm chữ.
${customPrompt ? `Yêu cầu bổ sung: ${customPrompt}` : ''}
${negativePrompt ? `Tránh: ${negativePrompt}` : ''}
Trả về 4 phiên bản khác nhau (khác light/background nhỏ) nhưng vẫn cùng phong cách.`;

      const base64Data = image.split(',')[1];
      
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [
            { inlineData: { data: base64Data, mimeType: 'image/png' } },
            { text: prompt }
          ]
        },
        config: {
          systemInstruction,
          imageConfig: {
            aspectRatio: "3:4"
          }
        }
      });

      const newResults: GeneratedImage[] = [];
      const timestamp = Date.now();
      
      for (const candidate of response.candidates || []) {
        if (!candidate.content?.parts) continue;
        
        for (const part of candidate.content.parts) {
          if (part.inlineData) {
            const result: GeneratedImage = {
              url: `data:image/png;base64,${part.inlineData.data}`,
              base64: part.inlineData.data,
              id: Math.random().toString(36).substr(2, 9),
              timestamp,
              preset: preset?.name || 'Custom'
            };
            newResults.push(result);
          }
        }
      }

      if (newResults.length === 0) {
        // Check if there's text feedback (e.g. safety block explanation)
        const feedback = response.candidates?.[0]?.content?.parts?.find(p => p.text)?.text;
        throw new Error(feedback || "Không có ảnh nào được tạo ra. Vui lòng thử lại hoặc thay đổi ảnh gốc/prompt.");
      }

      setResults(newResults);
      setHistory(prev => [...newResults, ...prev].slice(0, 20)); // Reduced limit to 20 to save space
      setStep(4);
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Đã có lỗi xảy ra trong quá trình tạo ảnh.");
    } finally {
      setIsGenerating(false);
    }
  };

  const reset = () => {
    setImage(null);
    setResults([]);
    setStep(1);
    setError(null);
  };

  const downloadImage = (base64: string, index: number) => {
    const link = document.createElement('a');
    link.href = `data:image/png;base64,${base64}`;
    link.download = `transformed-outfit-${index + 1}.png`;
    link.click();
  };

  const refine = (selectedImage: string) => {
    setImage(selectedImage);
    setStep(2);
    setResults([]);
  };

  const clearHistory = () => {
    if (confirm("Bạn có chắc chắn muốn xóa toàn bộ lịch sử?")) {
      setHistory([]);
    }
  };

  const deleteFromHistory = (id: string) => {
    setHistory(prev => prev.filter(item => item.id !== id));
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="glass sticky top-0 z-50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Sparkles className="text-white w-6 h-6" />
          </div>
          <div>
            <h1 className="font-display font-bold text-xl tracking-tight">AI Outfit Transformer</h1>
            <p className="text-xs text-neutral-400 font-medium">By: Lê Thanh Huy | Powered by Gemini</p>
          </div>
        </div>
        
        <button 
          onClick={() => setShowHistory(!showHistory)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 text-neutral-300 border border-white/10 hover:bg-white/10 transition-all text-sm font-medium"
        >
          <History size={16} />
          Lịch sử
        </button>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full p-6">
        <AnimatePresence mode="wait">
          {/* History View */}
          {showHistory && (
            <motion.div
              key="history"
              initial={{ opacity: 0, x: 100 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 100 }}
              className="fixed inset-y-0 right-0 w-full max-w-md glass z-[60] shadow-2xl flex flex-col"
            >
              <div className="p-6 border-b border-white/10 flex items-center justify-between">
                <h2 className="text-xl font-display font-bold flex items-center gap-2">
                  <History className="text-emerald-500" />
                  Lịch sử đã tạo
                </h2>
                <div className="flex gap-2">
                  <button onClick={clearHistory} className="p-2 text-neutral-500 hover:text-red-400 transition-colors" title="Xóa tất cả">
                    <Trash2 size={18} />
                  </button>
                  <button onClick={() => setShowHistory(false)} className="p-2 text-neutral-500 hover:text-white transition-colors">
                    <ChevronRight size={24} />
                  </button>
                </div>
              </div>
              
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {history.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-neutral-500 space-y-4">
                    <ImageIcon size={48} className="opacity-20" />
                    <p>Chưa có ảnh nào được tạo</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4">
                    {history.map((item) => (
                      <div key={item.id} className="group relative aspect-[3/4] rounded-xl overflow-hidden glass">
                        <img src={item.url} alt="History item" className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-2">
                          <div className="flex gap-2">
                            <button 
                              onClick={() => downloadImage(item.base64, 0)}
                              className="p-2 rounded-full bg-white text-neutral-900 hover:scale-110 transition-transform"
                            >
                              <Download size={14} />
                            </button>
                            <button 
                              onClick={() => refine(item.url)}
                              className="p-2 rounded-full bg-emerald-500 text-white hover:scale-110 transition-transform"
                            >
                              <RefreshCw size={14} />
                            </button>
                            <button 
                              onClick={() => deleteFromHistory(item.id)}
                              className="p-2 rounded-full bg-red-500 text-white hover:scale-110 transition-transform"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                          <p className="text-[10px] text-white/70">{item.preset}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* Step 1: Upload */}
          {step === 1 && (
            <motion.div 
              key="step1"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="h-[calc(100vh-12rem)] flex flex-col items-center justify-center"
            >
              <div className="text-center mb-12">
                <h2 className="text-4xl font-display font-bold mb-4">Bắt đầu biến đổi phong cách</h2>
                <p className="text-neutral-400 max-w-md mx-auto">Tải lên một bức ảnh chân dung rõ mặt để bắt đầu hành trình thay đổi diện mạo của bạn.</p>
              </div>

              <div 
                {...getRootProps()} 
                className={cn(
                  "w-full max-w-2xl aspect-video rounded-3xl border-2 border-dashed transition-all cursor-pointer flex flex-col items-center justify-center gap-4 group",
                  isDragActive ? "border-emerald-500 bg-emerald-500/5" : "border-neutral-800 hover:border-neutral-700 hover:bg-white/5"
                )}
              >
                <input {...getInputProps()} />
                <div className="w-16 h-16 rounded-2xl bg-slate-900 flex items-center justify-center group-hover:scale-110 transition-transform">
                  <Upload className={cn("w-8 h-8", isDragActive ? "text-emerald-500" : "text-slate-500")} />
                </div>
                <div className="text-center">
                  <p className="text-lg font-medium">Kéo thả hoặc nhấn để tải ảnh</p>
                  <p className="text-sm text-slate-500">PNG, JPG (Tối đa 10MB)</p>
                </div>
              </div>
            </motion.div>
          )}

          {/* Step 2: Presets & Controls */}
          {step === 2 && (
            <motion.div 
              key="step2"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8"
            >
              {/* Left: Preview & Presets */}
              <div className="lg:col-span-8 space-y-8">
                {error && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center gap-3 mb-6"
                  >
                    <AlertCircle size={20} />
                    <p className="text-sm font-medium">{error}</p>
                  </motion.div>
                )}

                <section>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-display font-bold flex items-center gap-2">
                      <ImageIcon size={20} className="text-emerald-500" />
                      Ảnh gốc
                    </h3>
                    <button onClick={reset} className="text-sm text-slate-400 hover:text-white flex items-center gap-1">
                      <RefreshCw size={14} /> Thay đổi
                    </button>
                  </div>
                  <div className="relative aspect-[3/4] max-h-[500px] rounded-2xl overflow-hidden glass">
                    <img src={image!} alt="Original" className="w-full h-full object-contain" />
                  </div>
                </section>

                <section>
                  <h3 className="text-lg font-display font-bold mb-4 flex items-center gap-2">
                    <Sparkles size={20} className="text-emerald-500" />
                    Chọn phong cách (Presets)
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() => setSelectedPreset(preset.id)}
                        className={cn(
                          "p-4 rounded-xl border text-left transition-all group",
                          selectedPreset === preset.id 
                            ? "border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500" 
                            : "border-slate-800 bg-slate-900 hover:border-slate-700"
                        )}
                      >
                        <preset.icon className={cn("w-6 h-6 mb-3", selectedPreset === preset.id ? "text-emerald-400" : "text-slate-500 group-hover:text-slate-300")} />
                        <p className="font-bold text-sm">{preset.name}</p>
                        <p className="text-[10px] text-slate-500 mt-1 line-clamp-1">{preset.description}</p>
                      </button>
                    ))}
                  </div>
                </section>
              </div>

              {/* Right: Advanced Controls */}
              <div className="lg:col-span-4 space-y-6">
                <div className="glass rounded-2xl p-6 sticky top-24">
                  <h3 className="text-lg font-display font-bold mb-6 flex items-center gap-2">
                    <Settings2 size={20} className="text-emerald-500" />
                    Tùy chỉnh nâng cao
                  </h3>

                  <div className="space-y-6">
                    {/* Camera Angle */}
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 block">Góc máy</label>
                      <select 
                        value={selectedAngle}
                        onChange={(e) => setSelectedAngle(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500"
                      >
                        {CAMERA_ANGLES.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                      </select>
                    </div>

                    {/* Framing */}
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 block">Khung hình</label>
                      <div className="flex gap-2">
                        {FRAMING.map(f => (
                          <button
                            key={f.id}
                            onClick={() => setSelectedFraming(f.id)}
                            className={cn(
                              "flex-1 py-2 rounded-lg text-xs font-medium border transition-all",
                              selectedFraming === f.id ? "bg-emerald-500 text-white border-emerald-500" : "bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700"
                            )}
                          >
                            {f.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Intensity */}
                    <div>
                      <div className="flex justify-between mb-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Mức độ thay đổi</label>
                        <span className="text-xs font-mono text-emerald-400">{intensity}%</span>
                      </div>
                      <input 
                        type="range" 
                        min="0" max="100" 
                        value={intensity} 
                        onChange={(e) => setIntensity(parseInt(e.target.value))}
                        className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                      />
                    </div>

                    {/* Custom Prompt */}
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 block">Ý tưởng thêm (Prompt)</label>
                      <textarea 
                        value={customPrompt}
                        onChange={(e) => setCustomPrompt(e.target.value)}
                        placeholder="Ví dụ: Đang cầm ly cà phê, đeo kính râm..."
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 min-h-[80px] resize-none"
                      />
                    </div>

                    {/* Negative Prompt */}
                    <div>
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 block">Tránh (Negative Prompt)</label>
                      <textarea 
                        value={negativePrompt}
                        onChange={(e) => setNegativePrompt(e.target.value)}
                        placeholder="Ví dụ: Méo mặt, mờ, logo..."
                        className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-500 min-h-[60px] resize-none"
                      />
                    </div>

                    <button
                      onClick={generateImages}
                      disabled={isGenerating}
                      className={cn(
                        "w-full py-4 rounded-xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg",
                        isGenerating 
                          ? "bg-slate-800 text-slate-500 cursor-not-allowed" 
                          : "bg-gradient-to-r from-emerald-500 to-cyan-500 text-white hover:scale-[1.02] active:scale-[0.98] shadow-emerald-500/20"
                      )}
                    >
                      {isGenerating ? (
                        <>
                          <RefreshCw className="animate-spin" size={20} />
                          Đang tạo ảnh...
                        </>
                      ) : (
                        <>
                          <Sparkles size={20} />
                          Tạo ảnh tuyệt phẩm
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* Step 4: Results */}
          {step === 4 && (
            <motion.div 
              key="step4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-8"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-3xl font-display font-bold">Kết quả hoàn tất</h2>
                  <p className="text-neutral-400">Chúng tôi đã tạo ra 4 phiên bản dựa trên yêu cầu của bạn.</p>
                </div>
                <div className="flex gap-3">
                  <button 
                    onClick={() => setStep(2)}
                    className="px-6 py-2 rounded-xl border border-slate-800 hover:bg-white/5 transition-all font-medium"
                  >
                    Quay lại chỉnh sửa
                  </button>
                  <button 
                    onClick={reset}
                    className="px-6 py-2 rounded-xl bg-slate-100 text-slate-900 hover:bg-white transition-all font-medium"
                  >
                    Tạo ảnh mới
                  </button>
                </div>
              </div>

              {error && (
                <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center gap-3">
                  <AlertCircle size={20} />
                  <p className="text-sm font-medium">{error}</p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {results.map((res, idx) => (
                  <motion.div 
                    key={idx}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: idx * 0.1 }}
                    className="group relative aspect-[3/4] rounded-2xl overflow-hidden glass"
                  >
                    <img src={res.url} alt={`Result ${idx + 1}`} className="w-full h-full object-cover" />
                    
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-4">
                      <div className="flex gap-3">
                        <button 
                          onClick={() => downloadImage(res.base64, idx)}
                          className="p-3 rounded-full bg-white text-neutral-900 hover:scale-110 transition-transform"
                          title="Tải về"
                        >
                          <Download size={20} />
                        </button>
                        <button 
                          onClick={() => refine(res.url)}
                          className="p-3 rounded-full bg-emerald-500 text-white hover:scale-110 transition-transform"
                          title="Tinh chỉnh từ ảnh này"
                        >
                          <RefreshCw size={20} />
                        </button>
                      </div>
                      <p className="text-xs font-medium text-white/80">Phiên bản {idx + 1}</p>
                    </div>
                  </motion.div>
                ))}
              </div>

              <div className="glass rounded-2xl p-8 text-center max-w-2xl mx-auto">
                <CheckCircle2 className="text-emerald-500 w-12 h-12 mx-auto mb-4" />
                <h3 className="text-xl font-bold mb-2">Bạn hài lòng với kết quả?</h3>
                <p className="text-neutral-400 text-sm mb-6">Bạn có thể tải về từng ảnh hoặc chọn một ảnh để tiếp tục tinh chỉnh thêm các chi tiết khác.</p>
                <div className="flex justify-center gap-4">
                  <button 
                    onClick={() => {
                      results.forEach((r, i) => downloadImage(r.base64, i));
                    }}
                    className="flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-500/20 transition-all font-bold"
                  >
                    <Download size={18} /> Tải tất cả (4 ảnh)
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="py-8 px-6 border-t border-slate-900 text-center">
        <p className="text-xs text-slate-500">© 2026 AI Outfit Transformer. By: Lê Thanh Huy | Chỉ sử dụng ảnh bạn có quyền sở hữu.</p>
      </footer>

      {/* Generation Overlay */}
      <AnimatePresence>
        {isGenerating && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center"
          >
            <div className="relative mb-8">
              <div className="w-24 h-24 rounded-full border-4 border-emerald-500/20 border-t-emerald-500 animate-spin" />
              <Sparkles className="absolute inset-0 m-auto text-emerald-500 w-8 h-8 animate-pulse" />
            </div>
            <h2 className="text-2xl font-display font-bold mb-2">Đang kiến tạo tuyệt phẩm...</h2>
            <p className="text-neutral-400 max-w-xs">Gemini Nano Banana đang phân tích khuôn mặt và thiết kế trang phục cho bạn. Quá trình này có thể mất 15-30 giây.</p>
            
            <div className="mt-12 w-full max-w-md space-y-4">
              {[
                "Đang giữ nguyên các đặc điểm khuôn mặt...",
                "Đang thiết kế bối cảnh theo phong cách đã chọn...",
                "Đang tối ưu hóa ánh sáng và màu sắc...",
                "Đang xuất 4 phiên bản độ phân giải cao..."
              ].map((text, i) => (
                <motion.div 
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 2 }}
                  className="flex items-center gap-3 text-sm text-neutral-500"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  {text}
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
