import React, { useState, useCallback } from 'react';
import { generateScript, generateAudio, generateImage } from './services/geminiService';
import { VideoProject, VideoFormat, CountryOption, Scene } from './types';
import { Controls } from './components/Controls';
import { Player } from './components/Player';

const App: React.FC = () => {
  const [project, setProject] = useState<VideoProject>({
    country: '',
    format: VideoFormat.Short,
    scenes: [],
    status: 'idle',
    currentSceneIndex: 0,
  });
  
  const [selectedCountry, setSelectedCountry] = useState<CountryOption | null>(null);
  const [generationProgress, setGenerationProgress] = useState<string>('');

  const handleGenerate = async () => {
    if (!selectedCountry) return;

    setProject(prev => ({ ...prev, status: 'scripting', scenes: [] }));
    setGenerationProgress('Writing Script...');

    try {
      // 1. Generate Script
      const scenes = await generateScript(selectedCountry.name, project.format);
      
      setProject(prev => ({ 
        ...prev, 
        country: selectedCountry.name, 
        scenes, 
        status: 'producing' 
      }));

      // 2. Generate Assets for each scene sequentially to avoid rate limits and provide progress
      const updatedScenes = [...scenes];
      
      for (let i = 0; i < scenes.length; i++) {
        setGenerationProgress(`Producing Scene ${i + 1}/${scenes.length}...`);
        
        // Add a small delay between scenes to prevent rate limiting (429) errors
        if (i > 0) {
            await new Promise(r => setTimeout(r, 1000));
        }

        try {
            const [audioBase64, imageBase64] = await Promise.all([
                generateAudio(scenes[i].narration),
                generateImage(`${selectedCountry.name} flag. ${scenes[i].visualPrompt}`, project.format)
            ]);

            updatedScenes[i] = {
                ...updatedScenes[i],
                audioData: audioBase64,
                imageData: imageBase64,
                isGenerating: false
            };

            // Update state progressively so UI shows progress
            setProject(prev => ({ ...prev, scenes: [...updatedScenes] }));
        } catch (error) {
            console.error(`Error generating assets for scene ${i}`, error);
            // Even if one fails, we continue. Mark as not generating so spinner stops.
            updatedScenes[i] = {
                ...updatedScenes[i],
                isGenerating: false
            };
            setProject(prev => ({ ...prev, scenes: [...updatedScenes] }));
        }
      }

      setProject(prev => ({ ...prev, status: 'ready' }));
      setGenerationProgress('');

    } catch (error) {
      console.error("Generation failed:", error);
      setGenerationProgress('Error: Failed to generate content. Check API Key.');
      setProject(prev => ({ ...prev, status: 'idle' }));
    }
  };

  const handleReset = () => {
    setProject({
        country: '',
        format: VideoFormat.Short,
        scenes: [],
        status: 'idle',
        currentSceneIndex: 0,
    });
    setGenerationProgress('');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white selection:bg-blue-500 selection:text-white">
      {/* Header */}
      <header className="p-6 border-b border-slate-800 bg-slate-900/50 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
            <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-500">
                FlagFacts AI
            </h1>
            <div className="text-xs text-slate-500 border border-slate-700 rounded-full px-3 py-1">
                Powered by Gemini 2.5
            </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 md:p-12">
        {project.status === 'idle' && (
            <div className="animate-fade-in-up">
                <div className="text-center mb-12">
                    <h2 className="text-4xl md:text-5xl font-extrabold mb-4 tracking-tight">
                        Create Viral Flag Videos <br/>
                        <span className="text-blue-500">in Seconds.</span>
                    </h2>
                    <p className="text-lg text-slate-400 max-w-2xl mx-auto">
                        Select a country, choose a format, and let AI generate a fully narrated video with visuals and fun facts.
                    </p>
                </div>
                <Controls 
                    selectedCountry={selectedCountry}
                    onSelectCountry={setSelectedCountry}
                    format={project.format}
                    onSelectFormat={(f) => setProject(prev => ({ ...prev, format: f }))}
                    onGenerate={handleGenerate}
                    isProcessing={false}
                />
            </div>
        )}

        {(project.status === 'scripting' || project.status === 'producing') && (
            <div className="flex flex-col items-center justify-center min-h-[50vh] text-center space-y-8 animate-pulse">
                <div className="relative w-32 h-32">
                    <div className="absolute inset-0 border-4 border-slate-800 rounded-full"></div>
                    <div className="absolute inset-0 border-4 border-blue-500 rounded-full border-t-transparent animate-spin"></div>
                    <div className="absolute inset-0 flex items-center justify-center text-4xl">
                        {selectedCountry?.flag}
                    </div>
                </div>
                <div>
                    <h3 className="text-2xl font-bold text-white mb-2">{generationProgress}</h3>
                    <p className="text-slate-400">
                        {project.scenes.filter(s => !s.isGenerating).length} / {project.scenes.length} scenes ready
                    </p>
                </div>
                {/* Visual Preview of Script being built */}
                <div className="w-full max-w-md bg-slate-900 rounded-lg p-4 text-left text-xs text-slate-500 font-mono h-32 overflow-hidden relative">
                    {project.scenes.length > 0 ? (
                        project.scenes.map((s, i) => (
                            <div key={i} className="mb-2 truncate">
                                <span className="text-blue-400">Scene {i+1}:</span> {s.narration.substring(0, 50)}...
                            </div>
                        ))
                    ) : (
                        <div className="italic">Generating script structure...</div>
                    )}
                    <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-slate-900 to-transparent"></div>
                </div>
            </div>
        )}

        {project.status === 'ready' && (
            <Player 
                scenes={project.scenes} 
                format={project.format} 
                onReset={handleReset}
            />
        )}
      </main>
    </div>
  );
};

export default App;
