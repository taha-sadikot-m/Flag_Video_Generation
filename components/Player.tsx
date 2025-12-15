import React, { useEffect, useRef, useState, useMemo } from 'react';
import { Scene, VideoFormat } from '../types';
import { pcmToAudioBuffer } from '../services/geminiService';

interface PlayerProps {
  scenes: Scene[];
  format: VideoFormat;
  onReset: () => void;
}

export const Player: React.FC<PlayerProps> = ({ scenes, format, onReset }) => {
  const [currentSceneIndex, setCurrentSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0); // 0 to 100 for current scene
  const [visibleWordCount, setVisibleWordCount] = useState(0);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const startTimeRef = useRef<number>(0);
  const durationRef = useRef<number>(1);
  const rafRef = useRef<number | null>(null);

  // Randomize zoom direction for each scene to keep it interesting
  // We use a ref or memo to keep it stable during the scene
  const zoomDirection = useMemo(() => Math.random() > 0.5 ? 'in' : 'out', [currentSceneIndex]);

  const currentScene = scenes[currentSceneIndex];
  const isPortrait = format === VideoFormat.Short;

  // Split narration into words for the karaoke effect
  const words = useMemo(() => {
    return currentScene?.narration ? currentScene.narration.split(' ') : [];
  }, [currentScene]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAudio();
      if (audioContextRef.current?.state !== 'closed') {
        audioContextRef.current?.close();
      }
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const playScene = async (index: number) => {
    stopAudio();
    if (index >= scenes.length) {
        setIsPlaying(false);
        return;
    }
    
    setCurrentSceneIndex(index);
    setIsPlaying(true);
    setProgress(0);
    setVisibleWordCount(0);

    const scene = scenes[index];

    if (!scene.audioData) {
        // Fallback if audio failed (shouldn't happen in happy path)
        setTimeout(() => playScene(index + 1), 3000); 
        return;
    }

    try {
        if (!audioContextRef.current) {
            audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        
        // Resume context if suspended (browser policy)
        if (audioContextRef.current.state === 'suspended') {
            await audioContextRef.current.resume();
        }

        // Use PCM decoder helper instead of decodeAudioData
        const buffer = pcmToAudioBuffer(scene.audioData, audioContextRef.current);
        
        const source = audioContextRef.current.createBufferSource();
        source.buffer = buffer;
        source.connect(audioContextRef.current.destination);
        
        source.onended = () => {
           playScene(index + 1);
        };

        sourceNodeRef.current = source;
        durationRef.current = buffer.duration;
        startTimeRef.current = audioContextRef.current.currentTime;
        
        source.start(0);
        
        // Start animation loop for progress bar and subtitles
        const animate = () => {
            if (!audioContextRef.current) return;
            const elapsed = audioContextRef.current.currentTime - startTimeRef.current;
            const p = Math.min((elapsed / durationRef.current) * 100, 100);
            setProgress(p);

            // Calculate how many words should be visible based on progress
            // This assumes linear speaking rate which is a good enough approximation for short sentences
            const totalWords = words.length;
            const wordsToShow = Math.ceil((p / 100) * totalWords);
            setVisibleWordCount(wordsToShow);
            
            if (p < 100) {
                rafRef.current = requestAnimationFrame(animate);
            }
        };
        rafRef.current = requestAnimationFrame(animate);

    } catch (e) {
        console.error("Audio playback error", e);
        // Skip to next if error
        setTimeout(() => playScene(index + 1), 1000);
    }
  };

  const stopAudio = () => {
    if (sourceNodeRef.current) {
        try {
            sourceNodeRef.current.stop();
            sourceNodeRef.current.disconnect();
        } catch (e) {} // Ignore if already stopped
        sourceNodeRef.current = null;
    }
    if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
    }
  };

  const togglePlay = () => {
    if (isPlaying) {
        stopAudio();
        setIsPlaying(false);
    } else {
        playScene(currentSceneIndex);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] w-full animate-fade-in">
      <div className={`relative bg-black rounded-2xl overflow-hidden shadow-2xl border-4 border-slate-800 ${
        isPortrait ? 'aspect-[9/16] w-full max-w-[360px]' : 'aspect-[16/9] w-full max-w-4xl'
      }`}>
        {/* Visual Layer */}
        {currentScene?.imageData ? (
            <div className={`w-full h-full overflow-hidden`}>
                <img 
                    src={`data:image/png;base64,${currentScene.imageData}`} 
                    alt="Scene visual" 
                    className={`w-full h-full object-cover transition-transform duration-[10000ms] ease-linear
                        ${isPlaying 
                            ? (zoomDirection === 'in' ? 'scale-125' : 'scale-100') 
                            : (zoomDirection === 'in' ? 'scale-100' : 'scale-125') // Start state
                        }
                        ${!isPlaying && zoomDirection === 'out' ? 'scale-125' : ''}
                    `}
                    style={{
                        transform: isPlaying 
                            ? (zoomDirection === 'in' ? 'scale(1.25)' : 'scale(1.0)') 
                            : (zoomDirection === 'in' ? 'scale(1.0)' : 'scale(1.25)')
                    }}
                />
            </div>
        ) : (
            <div className="w-full h-full flex items-center justify-center bg-slate-900 text-slate-500">
                <div className="text-center">
                   <p className="text-sm font-semibold text-slate-400">Visual Unavailable</p>
                   <p className="text-xs text-slate-600 mt-1">Image generation failed</p>
                </div>
            </div>
        )}

        {/* Text Overlay (Dynamic Subtitles) */}
        <div className="absolute inset-0 flex flex-col justify-end pb-20 px-4 pointer-events-none">
            <div className={`text-center transition-all duration-100`}>
                <p className={`
                    font-black uppercase text-white tracking-wide
                    ${isPortrait ? 'text-2xl leading-tight' : 'text-4xl leading-snug'}
                    drop-shadow-lg
                `}
                style={{
                    textShadow: '3px 3px 0 #000, -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000'
                }}
                >
                    {words.map((word, i) => (
                        <span 
                            key={i} 
                            className={`inline-block mr-1.5 transition-opacity duration-150 ${i < visibleWordCount ? 'opacity-100 scale-100' : 'opacity-0 scale-90'}`}
                        >
                            <span className={i === visibleWordCount - 1 ? 'text-yellow-400' : 'text-white'}>
                                {word}
                            </span>
                        </span>
                    ))}
                </p>
            </div>
        </div>

        {/* Scene Progress Indicator */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-white/20 z-10">
             <div 
                className="h-full bg-red-600 shadow-[0_0_10px_rgba(220,38,38,0.7)]"
                style={{ width: `${progress}%` }}
             />
        </div>

        {/* Controls Overlay (Visible on hover or pause) */}
        <div className={`absolute inset-0 flex items-center justify-center bg-black/40 transition-opacity duration-300 z-20 ${isPlaying ? 'opacity-0 hover:opacity-100' : 'opacity-100'}`}>
            <button 
                onClick={togglePlay}
                className="p-4 bg-white/20 backdrop-blur-sm rounded-full hover:bg-white/30 transition-all transform hover:scale-105 pointer-events-auto"
            >
                {isPlaying ? (
                    <svg className="w-12 h-12 text-white fill-current" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
                ) : (
                    <svg className="w-12 h-12 text-white fill-current" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                )}
            </button>
        </div>
      </div>

      {/* Meta Controls */}
      <div className="mt-8 flex gap-4 w-full max-w-md justify-center">
          <button 
            onClick={onReset}
            className="px-6 py-3 bg-slate-800 text-white font-bold rounded-lg hover:bg-slate-700 transition-colors shadow-lg border border-slate-700"
          >
            ✨ Create New Video
          </button>
          
          <div className="flex items-center gap-2 text-slate-400 text-sm font-medium bg-slate-900/50 px-4 rounded-lg border border-slate-800">
             <span>Shot {currentSceneIndex + 1} / {scenes.length}</span>
          </div>
      </div>
    </div>
  );
};