import { GoogleGenAI, Modality, LiveServerMessage } from "@google/genai";

const API_KEY = process.env.GEMINI_API_KEY;

if (!API_KEY) {
  console.warn("GEMINI_API_KEY is missing. AI features will not work.");
}

export const getLiveSession = async (callbacks: {
  onopen?: () => void;
  onmessage: (message: LiveServerMessage) => void;
  onerror?: (error: any) => void;
  onclose?: () => void;
}) => {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API_KEY_MISSING");
  }
  
  const ai = new GoogleGenAI({ apiKey });
  
  return ai.live.connect({
    model: "gemini-3.1-flash-live-preview",
    callbacks,
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
      },
      inputAudioTranscription: {}, // Transcription of user's voice
      outputAudioTranscription: {}, // Transcription of robot's voice (Writing)
      systemInstruction: "You are 'Bangla RoboBuddy', a friendly and helpful 3D robot companion. You specialize in speaking Bengali (Bangla) clearly and naturally. You are expressive and use a friendly tone. You can see the user if they share video or images. Your responses should be concise and engaging. You MUST respond in Bengali if the user speaks in Bengali. You can change your facial expression based on the mood of the conversation. IMPORTANT: When you speak, your words will be transcribed and displayed on the user's screen. If the user asks you to 'write' something specific (like a poem or a list), make sure to speak it clearly so it gets written down correctly. Always confirm what you are writing verbally in Bengali.",
    },
  });
};

export const generateTextResponse = async (prompt: string, imageBase64?: string) => {
  const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API_KEY_MISSING");
  }
  
  const ai = new GoogleGenAI({ apiKey });
  
  const model = ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: imageBase64 ? [
      { parts: [{ text: prompt }, { inlineData: { data: imageBase64, mimeType: "image/jpeg" } }] }
    ] : prompt,
  });
  const response = await model;
  return response.text;
};
