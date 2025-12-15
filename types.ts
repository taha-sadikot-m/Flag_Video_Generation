export enum VideoFormat {
  Short = '9:16',
  Long = '16:9',
}

export interface Scene {
  id: number;
  narration: string;
  visualPrompt: string;
  durationApprox: number;
  // Generated Assets
  audioData?: string; // base64
  imageData?: string; // base64
  isGenerating?: boolean;
}

export interface VideoProject {
  country: string;
  format: VideoFormat;
  scenes: Scene[];
  status: 'idle' | 'scripting' | 'producing' | 'ready' | 'playing';
  currentSceneIndex: number;
}

export interface CountryOption {
  code: string;
  name: string;
  flag: string;
}