/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment, ContactShadows } from '@react-three/drei';
import { MinimalFace, Expression } from './components/MinimalFace';
import { getLiveSession, generateTextResponse } from './lib/gemini';
import { Mic, MicOff, Send, Image as ImageIcon, MessageSquare, X, Loader2, Bot } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [expression, setExpression] = useState<Expression>('happy');
  const [isTalking, setIsTalking] = useState(false);
  const isLiveRef = useRef(false);
  const [isLive, setIsLive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [messages, setMessages] = useState<{ role: 'user' | 'bot', text: string, image?: string }[]>([]);
  const [inputText, setInputText] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const liveSessionRef = useRef<any>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioQueue = useRef<Int16Array[]>([]);
  const isPlayingRef = useRef(false);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Audio Playback Logic
  const playNextChunk = useCallback(async () => {
    if (audioQueue.current.length === 0 || isPlayingRef.current) return;
    
    isPlayingRef.current = true;
    setIsTalking(true);
    
    const chunk = audioQueue.current.shift()!;
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    
    if (audioContextRef.current.state === 'suspended') {
      await audioContextRef.current.resume();
    }
    
    const audioBuffer = audioContextRef.current.createBuffer(1, chunk.length, 24000);
    const channelData = audioBuffer.getChannelData(0);
    for (let i = 0; i < chunk.length; i++) {
      channelData[i] = chunk[i] / 32768;
    }
    
    const source = audioContextRef.current.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContextRef.current.destination);
    source.onended = () => {
      isPlayingRef.current = false;
      if (audioQueue.current.length === 0) {
        setIsTalking(false);
        setExpression('happy');
      }
      playNextChunk();
    };
    source.start();
  }, []);

  const startLive = async () => {
    try {
      setIsConnecting(true);
      
      // 1. Handle API Key Selection
      if (window.aistudio && !(await window.aistudio.hasSelectedApiKey())) {
        await window.aistudio.openSelectKey();
      }

      // 2. Initialize Audio Contexts (Must be in user gesture)
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      if (audioContextRef.current.state === 'suspended') {
        await audioContextRef.current.resume();
      }

      // 3. Get Media Stream
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("আপনার ব্রাউজারটি মাইক্রোফোন সাপোর্ট করে না।");
      }

      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 16000
        } 
      });
      streamRef.current = stream;
      
      const captureContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      if (captureContext.state === 'suspended') {
        await captureContext.resume();
      }

      // 4. Connect to Gemini Live
      const session = await getLiveSession({
        onopen: () => {
          setIsConnecting(false);
          setIsLive(true);
          isLiveRef.current = true;
          setExpression('happy');
          
          const source = captureContext.createMediaStreamSource(stream);
          const processor = captureContext.createScriptProcessor(4096, 1, 1);
          
          processor.onaudioprocess = (e) => {
            if (!isLiveRef.current) return;
            try {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmData = new Int16Array(inputData.length);
              for (let i = 0; i < inputData.length; i++) {
                pcmData[i] = Math.max(-1, Math.min(1, inputData[i])) * 32767;
              }
              
              const uint8 = new Uint8Array(pcmData.buffer);
              let binary = '';
              for (let i = 0; i < uint8.byteLength; i++) {
                binary += String.fromCharCode(uint8[i]);
              }
              const base64Data = btoa(binary);
              
              session.sendRealtimeInput({
                audio: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
              });
            } catch (err) {
              console.error("Audio processing error:", err);
            }
          };
          
          source.connect(processor);
          processor.connect(captureContext.destination);
          
          // Keep references for cleanup
          (window as any)._currentAudioProcessor = processor;
          (window as any)._currentAudioSource = source;
          (window as any)._currentCaptureContext = captureContext;
        },
        onmessage: (message) => {
          // Handle Robot's Voice Transcription & Audio
          if (message.serverContent?.modelTurn?.parts) {
            for (const part of message.serverContent.modelTurn.parts) {
              // Handle Audio
              if (part.inlineData?.data) {
                const base64Audio = part.inlineData.data;
                const binary = atob(base64Audio);
                const bytes = new Uint8Array(binary.length);
                for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
                const pcmData = new Int16Array(bytes.buffer);
                audioQueue.current.push(pcmData);
                setExpression('talking');
                playNextChunk();
              }
              
              // Handle Transcription (Writing)
              if (part.text) {
                setMessages(prev => {
                  const lastMsg = prev[prev.length - 1];
                  if (lastMsg && lastMsg.role === 'bot' && !lastMsg.image) {
                    return [...prev.slice(0, -1), { ...lastMsg, text: lastMsg.text + part.text }];
                  } else {
                    return [...prev, { role: 'bot', text: part.text }];
                  }
                });
              }
            }
          }
          
          if (message.serverContent?.interrupted) {
            audioQueue.current = [];
            setIsTalking(false);
            setExpression('surprised');
          }
        },
        onclose: () => {
          stopLive();
        },
        onerror: (err: any) => {
          console.error("Live Error:", err);
          stopLive();
          setExpression('sad');
          
          const errorMsg = err.message || "";
          if (errorMsg.includes("Requested entity was not found") || errorMsg.includes("API_KEY_MISSING") || errorMsg.includes("404")) {
            setMessages(prev => [...prev, { role: 'bot', text: "দয়া করে একটি বৈধ Paid API Key সিলেক্ট করুন। Free Key দিয়ে লাইভ মোড কাজ নাও করতে পারে।" }]);
            if (window.aistudio) window.aistudio.openSelectKey();
          } else if (errorMsg.includes("quota") || errorMsg.includes("429")) {
            setMessages(prev => [...prev, { role: 'bot', text: "আপনার কোটা শেষ হয়ে গেছে। দয়া করে কিছুক্ষণ পর চেষ্টা করুন।" }]);
          } else {
            setMessages(prev => [...prev, { role: 'bot', text: `কানেকশন সমস্যা: ${errorMsg || 'সার্ভারের সাথে যোগাযোগ করা যাচ্ছে না'}` }]);
          }
        },
      });
      
      liveSessionRef.current = session;
    } catch (err: any) {
      console.error("Failed to start live:", err);
      setIsConnecting(false);
      setExpression('sad');
      setMessages(prev => [...prev, { role: 'bot', text: `সমস্যা: ${err.message || 'মাইক্রোফোন বা কানেকশনে সমস্যা হয়েছে'}` }]);
    }
  };

  const stopLive = () => {
    isLiveRef.current = false;
    setIsLive(false);
    setIsConnecting(false);
    setIsTalking(false);
    setExpression('happy');

    if (liveSessionRef.current) {
      try { liveSessionRef.current.close(); } catch (e) {}
      liveSessionRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    
    // Cleanup capture context
    if ((window as any)._currentAudioProcessor) {
      try { (window as any)._currentAudioProcessor.disconnect(); } catch (e) {}
      (window as any)._currentAudioProcessor = null;
    }
    if ((window as any)._currentAudioSource) {
      try { (window as any)._currentAudioSource.disconnect(); } catch (e) {}
      (window as any)._currentAudioSource = null;
    }
    if ((window as any)._currentCaptureContext) {
      try { (window as any)._currentCaptureContext.close(); } catch (e) {}
      (window as any)._currentCaptureContext = null;
    }
  };

  const handleSendMessage = async () => {
    if (!inputText.trim() && !selectedImage) return;
    
    const userMsg = { role: 'user' as const, text: inputText, image: selectedImage || undefined };
    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setSelectedImage(null);
    setIsThinking(true);
    setExpression('thinking');

    try {
      const response = await generateTextResponse(userMsg.text, userMsg.image?.split(',')[1]);
      setMessages(prev => [...prev, { role: 'bot', text: response || "দুঃখিত, আমি এটি বুঝতে পারিনি।" }]);
      setExpression('happy');
    } catch (err) {
      console.error(err);
      setExpression('sad');
    } finally {
      setIsThinking(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setSelectedImage(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-[#0a0a0a] text-gray-100 font-sans overflow-hidden">
      {/* Header */}
      <header className="p-2 md:p-3 flex justify-between items-center border-b border-gray-800 bg-[#0a0a0a] z-10">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 md:w-8 md:h-8 bg-[#d48806] rounded-md flex items-center justify-center border border-gray-700">
            <Bot className="text-white w-4 h-4 md:w-5 md:h-5" />
          </div>
          <h1 className="text-base md:text-lg font-black tracking-tight text-[#d48806]">ROBOBUDDY <span className="hidden sm:inline text-gray-500 text-[10px] md:text-xs font-bold uppercase ml-1">BANGLA</span></h1>
        </div>
        <div className="flex items-center gap-2 md:gap-4">
          <button 
            onClick={isLive ? stopLive : startLive}
            disabled={isConnecting}
            className={`flex items-center gap-1.5 md:gap-2 px-3 md:px-5 py-1 md:py-1.5 rounded-full font-bold transition-all shadow-sm ${isLive ? 'bg-red-600 text-white' : 'bg-[#d48806] text-white hover:bg-[#b37406]'} ${isConnecting ? 'opacity-70 cursor-wait' : ''}`}
          >
            {isConnecting ? <Loader2 size={14} className="animate-spin md:w-4 md:h-4" /> : (isLive ? <MicOff size={14} className="md:w-4 md:h-4" /> : <Mic size={14} className="md:w-4 md:h-4" />)}
            <span className="text-[11px] md:text-sm">{isConnecting ? 'কানেক্ট হচ্ছে...' : (isLive ? 'বন্ধ করুন' : 'কথা বলুন')}</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 relative flex flex-col md:flex-row overflow-hidden">
        {/* 3D Robot View */}
        <div className="h-[35vh] md:h-auto md:flex-1 relative bg-[#0a0a0a] border-b md:border-b-0 md:border-r border-gray-800">
          <Canvas camera={{ position: [0, 0, 4], fov: 45 }}>
            <ambientLight intensity={0.2} />
            <pointLight position={[10, 10, 10]} intensity={0.5} />
            
            <MinimalFace expression={expression} isTalking={isTalking} />
            
            <OrbitControls enablePan={false} minDistance={2} maxDistance={6} />
          </Canvas>

          {/* Status Indicator */}
          <div className="absolute bottom-4 md:bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none">
            <AnimatePresence mode="wait">
              {isTalking && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="bg-gray-100/80 px-3 md:px-4 py-0.5 md:py-1 rounded-full backdrop-blur-md border border-gray-200"
                >
                  <p className="text-[8px] md:text-[10px] font-black text-[#d48806] uppercase tracking-widest">রোবট কথা বলছে...</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Chat Interface */}
        <div className="flex-1 md:flex-none md:w-[400px] bg-[#0a0a0a] flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4 md:space-y-6 scrollbar-hide">
            {messages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center p-4 md:p-8">
                <div className="w-16 h-16 md:w-20 md:h-20 bg-yellow-900/20 rounded-2xl flex items-center justify-center mb-4 border border-yellow-700/50">
                  <Bot className="w-8 h-8 md:w-10 md:h-10 text-[#d48806]" />
                </div>
                <h2 className="text-lg md:text-xl font-black text-[#d48806] mb-1">হ্যালো!</h2>
                <p className="text-gray-500 text-xs md:text-sm font-medium leading-relaxed">আমি আপনার বাংলা রোবোবাডি। আমার সাথে কথা বলুন অথবা মেসেজ পাঠান!</p>
              </div>
            )}
            {messages.map((msg, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, x: msg.role === 'user' ? 20 : -20 }}
                animate={{ opacity: 1, x: 0 }}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[90%] md:max-w-[85%] p-2.5 md:p-3 rounded-2xl text-xs md:text-sm font-bold shadow-sm border ${msg.role === 'user' ? 'bg-[#d48806] text-white border-[#b37406] rounded-tr-none' : 'bg-[#1a1a1a] text-gray-100 border-gray-800 rounded-tl-none'}`}>
                  {msg.image && <img src={msg.image} alt="Upload" className="rounded-xl mb-2 border border-gray-700 max-h-32 md:max-h-40 object-cover" />}
                  <p className="leading-relaxed">{msg.text}</p>
                </div>
              </motion.div>
            ))}
            {isThinking && (
              <div className="flex justify-start">
                <div className="bg-[#1a1a1a] p-2.5 md:p-3 rounded-2xl rounded-tl-none border border-gray-800">
                  <div className="flex gap-1">
                    <div className="w-1 h-1 md:w-1.5 md:h-1.5 bg-[#d48806] rounded-full animate-bounce" />
                    <div className="w-1 h-1 md:w-1.5 md:h-1.5 bg-[#d48806] rounded-full animate-bounce [animation-delay:0.2s]" />
                    <div className="w-1 h-1 md:w-1.5 md:h-1.5 bg-[#d48806] rounded-full animate-bounce [animation-delay:0.4s]" />
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <div className="p-3 md:p-4 bg-[#0a0a0a] border-t border-gray-800">
            {selectedImage && (
              <div className="relative inline-block mb-2 md:mb-3">
                <img src={selectedImage} alt="Preview" className="w-12 h-12 md:w-16 md:h-16 rounded-xl object-cover border border-[#d48806] shadow-sm" />
                <button 
                  onClick={() => setSelectedImage(null)}
                  className="absolute -top-1.5 -right-1.5 bg-red-600 text-white rounded-full p-1 shadow-md hover:bg-red-700"
                >
                  <X size={10} />
                </button>
              </div>
            )}
            <div className="flex items-center gap-2">
              <label className="cursor-pointer p-2 bg-[#1a1a1a] hover:bg-[#252525] rounded-xl transition-all">
                <ImageIcon size={18} className="text-gray-500 md:w-5 md:h-5" />
                <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
              </label>
              <input 
                type="text" 
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="মেসেজ..."
                className="flex-1 bg-[#1a1a1a] border border-transparent rounded-xl px-3 md:px-4 py-2 text-xs md:text-sm font-bold focus:outline-none focus:border-[#d48806] transition-all text-white"
              />
              <button 
                onClick={handleSendMessage}
                disabled={!inputText.trim() && !selectedImage}
                className="p-2 bg-[#d48806] text-white rounded-xl disabled:opacity-50 hover:scale-105 active:scale-95 transition-all shadow-md"
              >
                <Send size={18} className="md:w-5 md:h-5" />
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
