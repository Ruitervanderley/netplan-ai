
import React, { useState, useRef, useEffect } from 'react';
import { ProjectState, ChatMessage } from '../types';
import { analyzeNetworkProject, GeminiServiceError } from '../services/geminiService';
import { useToast } from './Toast';
import { Bot, Send, Loader2, X, Sparkles, Terminal } from 'lucide-react';

interface ChatProps {
  project: ProjectState;
  isOpen: boolean;
  onClose: () => void;
}

const Chat: React.FC<ChatProps> = ({ project, isOpen, onClose }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: "Sistemas online. Sou sua IA de suporte NetPlan. Como posso otimizar seu projeto hoje?"
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast, error: toastError } = useToast();

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isOpen]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;
    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', text: input };
    setMessages(prev => [...prev, userMsg]);
    const queryText = input;
    setInput('');
    setIsLoading(true);
    try {
      const responseText = await analyzeNetworkProject(project, queryText);
      setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'model', text: responseText }]);
    } catch (e) {
      let errorMessage = "Erro na conexão com o núcleo neural.";
      
      if (e instanceof GeminiServiceError) {
        errorMessage = e.message;
        
        // Mostrar toast específico baseado no tipo de erro
        if (e.code === 'MISSING_API_KEY') {
          toastError('Configure a chave da API Gemini no arquivo .env.local', 6000);
        } else if (e.code === 'RATE_LIMIT_ERROR') {
          toastError('Limite de requisições excedido. Aguarde alguns minutos.', 5000);
        } else if (e.code === 'NETWORK_ERROR') {
          toastError('Erro de conexão. Verifique sua internet.', 4000);
        } else {
          toastError(errorMessage, 4000);
        }
      } else {
        console.error('Erro desconhecido:', e);
        toastError('Erro inesperado ao processar sua solicitação.', 4000);
      }
      
      setMessages(prev => [...prev, { 
        id: (Date.now() + 1).toString(), 
        role: 'model', 
        text: `**Erro:** ${errorMessage}\n\nPor favor, tente novamente ou verifique sua configuração.`, 
        isError: true 
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="absolute bottom-6 right-6 w-[400px] h-[600px] glass-panel border border-blue-500/20 shadow-2xl rounded-3xl flex flex-col z-50 overflow-hidden scale-in-center">
      {/* Header */}
      <div className="flex justify-between items-center p-5 border-b border-white/5 bg-gradient-to-r from-blue-600/10 to-transparent">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500 flex items-center justify-center text-white shadow-glow">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-bold text-white tracking-tight">NetPlan Gemini</span>
            <span className="text-[9px] text-blue-400 font-bold uppercase tracking-widest animate-pulse-slow">Analista de Sistemas</span>
          </div>
        </div>
        <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full text-slate-400 hover:text-white transition-all"><X className="w-5 h-5" /></button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-6 custom-scrollbar bg-slate-950/20">
        {messages.map((msg) => (
          <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-2xl p-4 text-xs leading-relaxed ${
                msg.role === 'user' 
                  ? 'bg-blue-600 text-white font-medium shadow-lg shadow-blue-900/20' 
                  : 'bg-slate-900/80 text-slate-200 border border-white/5 font-mono'
              }`}
            >
              {msg.role === 'model' && <Terminal className="w-3 h-3 mb-2 text-blue-400 opacity-50" />}
              {msg.text}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-blue-500/5 border border-blue-500/10 rounded-2xl p-4 flex items-center gap-3">
              <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
              <span className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">Processando...</span>
            </div>
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-4 bg-slate-900/50 border-t border-white/5">
        <div className="flex gap-2 bg-slate-950 border border-slate-800 rounded-2xl p-1.5 focus-within:border-blue-500/50 transition-all">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Comando ou dúvida técnica..."
            className="flex-1 bg-transparent text-white text-xs px-3 py-2 outline-none placeholder:text-slate-700"
          />
          <button onClick={handleSend} disabled={isLoading || !input.trim()} className="bg-blue-600 hover:bg-blue-500 disabled:opacity-20 text-white p-2.5 rounded-xl transition-all">
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default Chat;
