import { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { Send, Menu, Bot, Sparkles, ArrowDown, Plus, X, FileText, Reply, Copy, Check } from 'lucide-react';
import { aiService, type ModelType, type Message } from '../services/aiService';
import { db, type ChatMessage, type Conversation } from '../services/supabase';
import { useAuth } from '../context/AuthContext';
import { useConfig } from '../context/ConfigContext';
import { motion } from 'motion/react';
import ThinkingIndicator from './ThinkingIndicator';
import * as pdfjsLib from 'pdfjs-dist';
// Use Vite's worker loader to reliably load the local worker
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.mjs?url';

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

async function extractTextFromPDF(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items.map((item: any) => item.str).join(' ');
    fullText += pageText + '\n';
  }
  return fullText;
}

function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createLocal(role: 'user' | 'assistant', content: string, convId: string, userId: string): ChatMessage {
  return { id: uid(), conversation_id: convId, user_id: userId, role, content, created_at: new Date().toISOString() };
}

interface ChatViewProps {
  conversationId: string | null;
  onToggleSidebar: () => void;
  onOpenSettings: () => void;
  onConversationCreated?: (id: string) => void;
}

export default function ChatView({ conversationId, onToggleSidebar, onOpenSettings, onConversationCreated }: ChatViewProps) {
  const { user, isGuest } = useAuth();
  const { isAiReady, isGeminiReady, isGroqReady, isOpenRouterReady } = useConfig();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [model, setModel] = useState<ModelType>('gemini-2.5-flash');
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [showScrollBtn, setShowScrollBtn] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const currentModelReady = model === 'gemini-2.5-flash' 
    ? isGeminiReady 
    : model.startsWith('openrouter-') 
      ? isOpenRouterReady 
      : isGroqReady;

  // Load conversation when ID changes
  useEffect(() => {
    if (conversationId) {
      loadConversation(conversationId);
    } else {
      setConversation(null);
      setMessages([]);
    }
  }, [conversationId]);

  // Auto-scroll to bottom
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Frame-precise video loop — skip the last 1.5s of frozen frames
  useEffect(() => {
    let raf: number;
    const loopCheck = () => {
      const v = videoRef.current;
      if (v && v.duration && v.currentTime >= v.duration - 1.5) {
        v.currentTime = 0;
        v.play().catch(() => {});
      }
      raf = requestAnimationFrame(loopCheck);
    };
    raf = requestAnimationFrame(loopCheck);
    return () => cancelAnimationFrame(raf);
  }, []);

  const loadConversation = async (id: string) => {
    if (isGuest || !user) return;
    try {
      const msgs = await db.loadMessages(id);
      setMessages(msgs);
      setConversation({ id, user_id: user.id, title: 'Chat', model_used: model, created_at: '' });
    } catch (e) {
      console.error(e);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleScroll = () => {
    const el = chatContainerRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBtn(distFromBottom > 200);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      console.error('Failed to copy text', err);
    }
  };

  const handleReply = (text: string) => {
    const snippet = text.length > 150 ? text.substring(0, 150) + '...' : text;
    const quote = `> ${snippet.replace(/\n/g, '\n> ')}\n\n`;
    setInput((prev) => (prev ? prev + '\n\n' + quote : quote));
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.scrollTop = inputRef.current.scrollHeight;
      }
    }, 50);
  };

  const handleSend = async () => {
    if ((!input.trim() && files.length === 0) || !user) return;

    let userText = input.trim();
    if (files.length > 0) {
      const fileContents = await Promise.all(
        files.map(async (file) => {
          try {
            let text = '';
            if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
              text = await extractTextFromPDF(file);
            } else if (file.type.startsWith('text/') || file.type === 'application/json' || file.name.match(/\.(md|csv|js|ts|tsx|jsx|html|css|txt)$/i)) {
              text = await file.text();
            } else {
              text = `[Binary/Media File Uploaded: ${file.name} - The system currently only extracts text, so this binary content cannot be read directly.]`;
            }
            // Remove null bytes (\x00) which crash PostgreSQL
            text = text.replace(/\0/g, '');
            return `\n\n--- Document: ${file.name} ---\n${text}\n--- End of Document ---`;
          } catch (err) {
            console.error(`Failed to read file ${file.name}`, err);
            return `\n\n--- Document: ${file.name} ---\n[Error reading file contents]\n--- End of Document ---`;
          }
        })
      );
      userText += fileContents.join('');
    }

    if (!userText.trim()) return;

    setInput('');
    setFiles([]);

    let conv = conversation;
    let userMsg: ChatMessage;

    if (isGuest) {
      if (!conv) {
        conv = { 
          id: `local-${Date.now()}`, 
          user_id: user.id, 
          title: userText ? userText.substring(0, 30) + '...' : 'File Upload', 
          model_used: model, 
          created_at: new Date().toISOString() 
        };
        setConversation(conv);
      }
      userMsg = createLocal('user', userText, conv.id, user.id);
      setMessages((prev) => [...prev, userMsg]);
    } else {
      if (!conv) {
        try {
          const title = userText ? userText.substring(0, 30) + '...' : 'File Upload';
          conv = await db.startConversation(user.id, model, title);
          setConversation(conv);
          onConversationCreated?.(conv.id);
        } catch (e) {
          console.error('Failed to create conversation', e);
          return;
        }
      }
      try {
        userMsg = await db.saveMessage(conv.id, user.id, 'user', userText);
        setMessages((prev) => [...prev, userMsg]);
      } catch (e) {
        console.error('Failed to save message', e);
        return;
      }
    }

    try {
      setIsLoading(true);
      const history: Message[] = [...messages, userMsg].map((m) => ({ role: m.role, content: m.content }));

      const HIGH_DEMAND_MSG = 'This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.';
      const MAX_RETRIES = 10;
      const RETRY_DELAY_MS = 3000;

      let responseText = '';
      let attempts = 0;

      while (attempts < MAX_RETRIES) {
        attempts++;
        try {
          responseText = await aiService.sendMessage(model, history);
        } catch (err: any) {
          // If the error itself is the high-demand message, treat it as retryable
          if (err.message?.includes('high demand') && attempts < MAX_RETRIES) {
            await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
            continue;
          }
          throw err; // Re-throw non-retryable errors
        }

        if (responseText.includes('high demand') && attempts < MAX_RETRIES) {
          // High demand — wait and silently retry, keep ThinkingIndicator visible
          await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
          continue;
        }
        break; // Got a real response
      }

      if (isGuest) {
        const aiMsg = createLocal('assistant', responseText, conv!.id, user.id);
        setMessages((prev) => [...prev, aiMsg]);
      } else {
        const aiMsg = await db.saveMessage(conv!.id, user.id, 'assistant', responseText);
        setMessages((prev) => [...prev, aiMsg]);
      }
    } catch (error: any) {
      const errMsg = createLocal('assistant', error.message || 'Error communicating with AI. Check your API keys in Settings.', conv!.id, user.id);
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const autoResize = (el: HTMLTextAreaElement) => {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  };

  return (
    <div className="flex-1 flex flex-col h-screen bg-black text-white relative">
      {/* Dynamic Background Noise */}
      <div className="noise-overlay z-0" />
      
      {/* Twinkling Stars Layer */}
      <div className="stars-bg" />

      {/* Cinematic Video Background — frame-precise seamless loop */}
      <video 
        ref={videoRef}
        autoPlay 
        muted 
        playsInline 
        className="fixed inset-0 w-full h-full object-cover opacity-30 mix-blend-screen pointer-events-none z-0"
      >
        <source src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260508_064122_c4750c0e-7476-4b44-94a2-a85a65c63bf2.mp4" type="video/mp4" />
      </video>
      
      {/* Header */}
      <header className="h-16 flex items-center justify-between px-6 border-b border-white/5 bg-black/80 backdrop-blur-md z-10">
        <div className="flex items-center gap-4">
          <button 
            className="p-2 rounded-lg hover:bg-white/5 transition-colors text-white/70 hover:text-white"
            onClick={onToggleSidebar} 
            aria-label="Open menu"
          >
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#3d81e3]" />
            <h1 className="font-bold text-lg tracking-tight">SpaceAi</h1>
          </div>
        </div>

        <div className="relative flex items-center">
          <div className="absolute left-3 w-2 h-2 rounded-full bg-[#3d81e3] animate-pulse pointer-events-none" />
          <select 
            className="appearance-none pl-7 pr-8 py-1.5 rounded-full bg-[#3d81e3]/10 border border-[#3d81e3]/20 hover:bg-[#3d81e3]/20 transition-colors text-xs font-semibold text-[#3d81e3] cursor-pointer outline-none focus:ring-2 focus:ring-[#3d81e3]/50"
            value={model}
            onChange={(e) => setModel(e.target.value as ModelType)}
          >
            <optgroup label="Google">
              <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
            </optgroup>
            <optgroup label="Groq">
              <option value="llama-3">Llama 3 70B</option>
            </optgroup>
            <optgroup label="OpenRouter (Free)">
              <option value="openrouter-gemma-free">Gemma 4 31B (Free)</option>
              <option value="openrouter-nemotron-free">Nemotron Nano 30B (Free)</option>
              <option value="openrouter-gptoss-free">GPT-OSS 20B (Free)</option>
            </optgroup>
            <optgroup label="Local (Unlimited)">
              <option value="ollama-local">Ollama (Llama 3)</option>
            </optgroup>
          </select>
          <div className="absolute right-2 pointer-events-none opacity-60">
            <ArrowDown size={14} />
          </div>
        </div>
      </header>

      {/* Setup Banners */}
      {!isAiReady && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="m-4 p-4 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-between z-10"
        >
          <div className="flex items-center gap-3 text-orange-200">
            <Sparkles size={18} />
            <div className="text-sm">
              <strong className="block text-orange-100">AI keys not configured</strong>
              <p className="opacity-80">Add your Gemini or Groq API key in Settings to start chatting.</p>
            </div>
          </div>
          <button className="px-4 py-2 rounded-lg bg-orange-500/20 hover:bg-orange-500/30 text-orange-100 text-sm font-semibold transition-colors" onClick={onOpenSettings}>
            Settings →
          </button>
        </motion.div>
      )}

      {isAiReady && !currentModelReady && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="m-4 p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-200 text-sm text-center z-10"
        >
          {model === 'gemini-2.5-flash'
            ? 'Gemini key missing — switch to another model or update Settings.'
            : model.startsWith('openrouter-')
              ? 'OpenRouter key missing — switch to another model or update Settings.'
              : 'Groq key missing — switch to another model or update Settings.'}
        </motion.div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 z-10 scroll-smooth" ref={chatContainerRef} onScroll={handleScroll}>
        {messages.length === 0 && !isLoading && (
          <div className="flex flex-col items-center justify-center h-full text-center opacity-60">
            <div className="w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center mb-6">
              <Sparkles size={32} className="text-[#3d81e3]" />
            </div>
            <h2 className="text-2xl font-bold mb-2">Welcome to SpaceAi</h2>
            <p className="max-w-md">Start a conversation with your AI assistant. Ask anything about the universe.</p>
          </div>
        )}

        {messages.map((msg, i) => {
          const isUser = msg.role === 'user';
          return (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: Math.min(i * 0.05, 0.5) }}
              key={msg.id}
              className={`flex gap-4 ${isUser ? 'justify-end' : 'justify-start'} group`}
            >
              {!isUser && (
                <div className="w-8 h-8 rounded-full bg-[#3d81e3]/20 border border-[#3d81e3]/30 flex flex-shrink-0 items-center justify-center text-[#3d81e3] mt-1">
                  <Bot size={16} />
                </div>
              )}
              <div 
                className={`max-w-[85%] md:max-w-[75%] rounded-2xl px-5 py-3 ${
                  isUser 
                    ? 'liquid-glass bg-[#3d81e3]/80 border border-[#3d81e3]/50 text-white rounded-br-sm shadow-[0_4px_20px_rgba(61,129,227,0.4)] backdrop-blur-md' 
                    : 'liquid-glass bg-white/5 rounded-bl-sm border border-white/10 prose prose-invert max-w-none backdrop-blur-md shadow-2xl'
                }`}
              >
                {isUser ? (
                  <div className="whitespace-pre-wrap text-[15px]">
                    {msg.content.includes('--- Document: ') ? (
                      <>
                        <p>{msg.content.split('--- Document: ')[0].trim() || 'Attached documents:'}</p>
                        <div className="mt-2 text-xs opacity-70 bg-white/10 px-3 py-2 rounded-lg">
                          {[...msg.content.matchAll(/--- Document: (.*?) ---/g)].map((m, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <FileText size={12} /> {m[1]}
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      msg.content
                    )}
                  </div>
                ) : (
                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                )}
              </div>
              {!isUser && (
                <div className="flex flex-row items-end opacity-0 group-hover:opacity-100 transition-opacity pb-2 gap-1">
                  <button 
                    className="flex items-center gap-1.5 text-xs text-white/50 hover:text-white transition-colors py-1.5 px-2.5 rounded-lg hover:bg-white/10"
                    onClick={() => handleCopy(msg.id, msg.content)}
                    aria-label="Copy this message"
                  >
                    {copiedId === msg.id ? <Check size={14} className="text-green-400" /> : <Copy size={14} />} 
                    {copiedId === msg.id ? 'Copied' : 'Copy'}
                  </button>
                  <button 
                    className="flex items-center gap-1.5 text-xs text-white/50 hover:text-white transition-colors py-1.5 px-2.5 rounded-lg hover:bg-white/10"
                    onClick={() => handleReply(msg.content)}
                    aria-label="Reply to this message"
                  >
                    <Reply size={14} /> Reply
                  </button>
                </div>
              )}
            </motion.div>
          );
        })}

        {isLoading && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex gap-4 justify-start"
          >
            <div className="w-8 h-8 rounded-full bg-[#3d81e3]/20 border border-[#3d81e3]/30 flex flex-shrink-0 items-center justify-center text-[#3d81e3] mt-1">
              <Bot size={16} />
            </div>
            <div className="liquid-glass bg-white/5 rounded-2xl rounded-bl-sm px-5 py-4 border border-white/10">
              <ThinkingIndicator />
            </div>
          </motion.div>
        )}

        <div ref={messagesEndRef} className="h-4" />
      </div>

      {/* Scroll to bottom */}
      {showScrollBtn && (
        <button 
          className="absolute bottom-24 right-8 w-10 h-10 rounded-full bg-[#3d81e3] text-white shadow-[0_0_15px_rgba(61,129,227,0.4)] flex items-center justify-center hover:scale-110 transition-all z-20"
          onClick={scrollToBottom} 
          aria-label="Scroll to bottom"
        >
          <ArrowDown size={18} />
        </button>
      )}

      {/* Input */}
      <div className="p-4 md:px-8 md:pb-8 z-10 relative">
        <div className="max-w-4xl mx-auto relative group">
          <div className="absolute inset-0 bg-gradient-to-r from-[#3d81e3]/20 to-purple-500/20 rounded-2xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
          <div className="liquid-glass relative flex items-end bg-black/80 backdrop-blur-2xl border border-white/10 rounded-2xl p-2 transition-all shadow-2xl focus-within:border-[#3d81e3]/50 focus-within:shadow-[0_0_30px_rgba(61,129,227,0.25)]">
            <button 
              className="flex-shrink-0 m-1 w-10 h-10 rounded-xl flex items-center justify-center transition-all bg-white/5 hover:bg-white/10 text-white/50 hover:text-white"
              aria-label="Attach file"
              onClick={() => {
                const fileInput = document.getElementById('chat-file-upload');
                if (fileInput) fileInput.click();
              }}
            >
              <Plus size={20} />
            </button>
            <input 
              type="file" 
              id="chat-file-upload" 
              className="hidden" 
              multiple
              onChange={(e) => {
                if (e.target.files) {
                  setFiles(prev => [...prev, ...Array.from(e.target.files!)]);
                }
                e.target.value = '';
              }} 
            />
            
            <div className="flex-1 flex flex-col min-w-0">
              {files.length > 0 && (
                <div className="flex flex-wrap gap-2 px-4 pt-2 pb-1">
                  {files.map((file, idx) => (
                    <div key={idx} className="flex items-center gap-2 bg-white/10 rounded-lg px-2 py-1 max-w-[200px]">
                      <FileText size={14} className="text-[#3d81e3] flex-shrink-0" />
                      <span className="text-xs truncate">{file.name}</span>
                      <button 
                        onClick={() => setFiles(prev => prev.filter((_, i) => i !== idx))}
                        className="text-white/50 hover:text-white flex-shrink-0"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <textarea
                ref={inputRef}
                className="w-full max-h-40 bg-transparent text-white px-4 py-3 resize-none outline-none text-[15px] placeholder-white/30"
                placeholder="Message SpaceAi..."
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  autoResize(e.target);
                }}
                onKeyDown={handleKeyDown}
                rows={1}
              />
            </div>
            <button
              className={`flex-shrink-0 m-1 w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                (input.trim() || files.length > 0) && currentModelReady && !isLoading 
                  ? 'bg-[#3d81e3] text-white hover:scale-105 active:scale-95 shadow-[0_0_15px_rgba(61,129,227,0.4)]' 
                  : 'bg-white/5 text-white/20'
              }`}
              onClick={handleSend}
              disabled={(!input.trim() && files.length === 0) || isLoading || !currentModelReady}
              aria-label="Send message"
            >
              <Send size={18} className={(input.trim() || files.length > 0) && currentModelReady && !isLoading ? 'ml-0.5' : ''} />
            </button>
          </div>
          <p className="text-center mt-3 text-[11px] text-white/30 font-medium">
            SpaceAi can make mistakes. Consider verifying important information.
          </p>
        </div>
      </div>
    </div>
  );
}
