import { loadConfig, isConfigured } from './config';

export type Role = 'user' | 'assistant';

export interface Message {
  role: Role;
  content: string;
}

export type ModelType = 'gemini-2.5-flash' | 'llama-3';

const GEMINI_MODEL_ID = 'gemini-2.5-flash';

export const aiService = {
  async sendMessage(model: ModelType, history: Message[]): Promise<string> {
    if (model === 'gemini-2.5-flash') {
      return this.sendToGemini(history);
    }
    return this.sendToGroq(history);
  },

  async sendToGemini(history: Message[]): Promise<string> {
    const cfg = loadConfig();
    if (!isConfigured(cfg.geminiApiKey)) {
      throw new Error('Gemini API key is not configured. Go to Settings to add it.');
    }

    const contents = history.map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    }));

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL_ID}:generateContent?key=${cfg.geminiApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents }),
      }
    );

    const data = await response.json();
    if (data.error) {
      throw new Error(data.error.message || 'Error from Gemini API');
    }
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  },

  async sendToGroq(history: Message[]): Promise<string> {
    const cfg = loadConfig();
    if (!isConfigured(cfg.groqApiKey)) {
      throw new Error('Groq API key is not configured. Go to Settings to add it.');
    }

    const messages = history.map((msg) => ({
      role: msg.role,
      content: msg.content,
    }));

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.groqApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages,
      }),
    });

    const data = await response.json();
    if (data.error) {
      throw new Error(data.error.message || 'Error from Groq API');
    }
    return data.choices?.[0]?.message?.content || '';
  },
};
