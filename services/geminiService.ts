import { GoogleGenAI, Type, Modality } from "@google/genai";
import { Scene, VideoFormat } from "../types";
import { SAMPLE_RATE } from "../constants";

// Helper to decode base64 string to audio buffer for the Player using raw PCM data
export const pcmToAudioBuffer = (base64Audio: string, ctx: AudioContext): AudioBuffer => {
  const binaryString = atob(base64Audio);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  // Convert Uint8Array to Int16Array (PCM data)
  // Ensure we are reading 16-bit integers
  const dataInt16 = new Int16Array(bytes.buffer);
  
  const numChannels = 1;
  const frameCount = dataInt16.length;
  
  const buffer = ctx.createBuffer(numChannels, frameCount, SAMPLE_RATE);
  const channelData = buffer.getChannelData(0);
  
  for (let i = 0; i < frameCount; i++) {
    // Normalize 16-bit integer to float [-1.0, 1.0]
    channelData[i] = dataInt16[i] / 32768.0;
  }
  
  return buffer;
};

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

// Generic retry wrapper for API calls to handle transient errors or rate limits
const withRetry = async <T>(fn: () => Promise<T>, retries = 3): Promise<T> => {
  let lastError;
  for (let i = 0; i < retries; i++) {
    try {
      return await fn();
    } catch (e) {
      console.warn(`Attempt ${i + 1} failed. Retrying...`, e);
      lastError = e;
      // Exponential backoff: 2s, 4s, 6s
      await new Promise(r => setTimeout(r, 2000 * (i + 1)));
    }
  }
  throw lastError;
};

export const generateScript = async (country: string, format: VideoFormat): Promise<Scene[]> => {
  return withRetry(async () => {
    const isShort = format === VideoFormat.Short;
    // We want fast pacing. 60s video should have ~10-12 shots (5s each). 
    // Long video (2-5 mins) should have ~30-50 shots.
    const shotCount = isShort ? 12 : 30;
    
    const systemInstruction = `You are an expert video editor for a high-retention content agency. 
    Create a viral, fast-paced video script about the flag of ${country}.
    
    CRITICAL RULES:
    1. Break the script into exactly ${shotCount} short, punchy "shots".
    2. Each shot must be 1 short sentence max.
    3. The narration must be hook-driven and exciting (e.g., "Did you know?", "Secret meaning!", "Bet you didn't see this!").
    4. For the 'visualPrompt', describe a HIGHLY SPECIFIC single image frame. Use cinematic keywords like "Extreme Close-up of texture", "Wide drone shot of landscape", "Macro shot of stitching", "Cinematic lighting", "3D Render", "Historical painting style".
    5. VARY the visual style. Do not just say "The flag". Say "The flag waving on a stormy ship", "The flag painted on a face", etc.
    `;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Generate a list of exactly ${shotCount} shots.`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              narration: { type: Type.STRING, description: "One short, punchy sentence of voiceover." },
              visualPrompt: { type: Type.STRING, description: "Detailed image generation prompt with camera angle and lighting." },
              durationApprox: { type: Type.NUMBER, description: "Estimated duration in seconds (usually 3-5)." }
            },
            required: ["narration", "visualPrompt", "durationApprox"]
          }
        }
      }
    });

    if (!response.text) throw new Error("No script generated");
    
    const rawScenes = JSON.parse(response.text);
    return rawScenes.map((s: any, index: number) => ({
      ...s,
      id: index,
      isGenerating: true // Mark as needing asset generation
    }));
  });
};

export const generateAudio = async (text: string): Promise<string> => {
  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            // Using a deeper, more narrator-like voice if available, otherwise Kore is good
            prebuiltVoiceConfig: { voiceName: 'Fenrir' }, 
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error("Failed to generate audio");
    return base64Audio;
  });
};

export const generateImage = async (prompt: string, format: VideoFormat): Promise<string> => {
  return withRetry(async () => {
    const aspectRatio = format === VideoFormat.Short ? "9:16" : "16:9";
    
    // Enhance the prompt to ensure high quality if the LLM didn't add it
    const enhancedPrompt = `${prompt} . 8k resolution, photorealistic, cinematic lighting, masterpiece, sharp focus.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [{ text: enhancedPrompt }],
      },
      config: {
        imageConfig: {
          aspectRatio: aspectRatio 
        }
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return part.inlineData.data;
      }
    }
    throw new Error("No image generated");
  });
};