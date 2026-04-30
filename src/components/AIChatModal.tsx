import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Send, Bot, User, Loader2, MessageSquare, Sparkles } from 'lucide-react';
import { geminiService, ChatMessage } from '../services/geminiService';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface AIChatModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AIChatModal({ isOpen, onClose }: AIChatModalProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'model', text: "Hello! I'm your VTS Better Assistant. How can I help you today? You can ask about game rules, betting strategies, or how to manage your account." }
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput("");
    setMessages(prev => [...prev, { role: 'user', text: userMessage }]);
    setIsLoading(true);

    try {
      const response = await geminiService.chat(messages, userMessage);
      setMessages(prev => [...prev, { role: 'model', text: response }]);
    } catch (error) {
      setMessages(prev => [...prev, { role: 'model', text: "I encountered an error. Please try again." }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }} 
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]"
          />
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed bottom-4 right-4 w-[90vw] sm:w-[400px] h-[600px] max-h-[80vh] bg-[#1a1a1a] border border-[#262626] rounded-3xl shadow-2xl z-[101] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="p-6 border-b border-[#262626] flex items-center justify-between bg-[#1e1e1e]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-[#2979ff]/10 rounded-xl flex items-center justify-center">
                  <Bot className="w-6 h-6 text-[#2979ff]" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-widest">AI Assistant</h3>
                  <div className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[10px] text-[#8e9299] font-bold uppercase tracking-tight">VTS Better AI Online</span>
                  </div>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="p-2 hover:bg-[#262626] rounded-full transition-colors text-[#8e9299] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Messages */}
            <div 
              ref={scrollRef}
              className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin scrollbar-thumb-[#333]"
            >
              {messages.map((msg, i) => (
                <div 
                    key={i}
                    className={cn(
                        "flex gap-3",
                        msg.role === 'user' ? "flex-row-reverse" : "flex-row"
                    )}
                >
                    <div className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
                        msg.role === 'user' ? "bg-[#262626]" : "bg-[#2979ff]/10"
                    )}>
                        {msg.role === 'user' ? (
                            <User className="w-4 h-4 text-[#8e9299]" />
                        ) : (
                            <Sparkles className="w-4 h-4 text-[#2979ff]" />
                        )}
                    </div>
                    <div className={cn(
                        "max-w-[80%] p-4 rounded-2xl text-[13px] leading-relaxed",
                        msg.role === 'user' 
                            ? "bg-[#2979ff] text-white rounded-tr-none" 
                            : "bg-[#262626] text-[#e0e0e0] rounded-tl-none border border-[#333]"
                    )}>
                        {msg.text}
                    </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#2979ff]/10 flex items-center justify-center">
                        <Loader2 className="w-4 h-4 text-[#2979ff] animate-spin" />
                    </div>
                    <div className="bg-[#262626] p-4 rounded-2xl rounded-tl-none border border-[#333]">
                        <div className="flex gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#4a4a4a] animate-bounce" />
                            <span className="w-1.5 h-1.5 rounded-full bg-[#4a4a4a] animate-bounce [animation-delay:0.2s]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-[#4a4a4a] animate-bounce [animation-delay:0.4s]" />
                        </div>
                    </div>
                </div>
              )}
            </div>

            {/* Input */}
            <form onSubmit={handleSend} className="p-6 bg-[#1e1e1e] border-t border-[#262626]">
              <div className="relative">
                <input 
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask anything..."
                  className="w-full bg-[#262626] border border-[#333] rounded-2xl pl-6 pr-14 py-4 text-white text-sm outline-none focus:border-[#2979ff] transition-all"
                />
                <button 
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  className="absolute right-2 top-2 p-3 bg-[#2979ff] hover:bg-[#3d91ff] disabled:opacity-20 rounded-xl text-white transition-all active:scale-95"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[10px] text-center text-[#4a4a4a] mt-4 font-bold uppercase tracking-widest flex items-center justify-center gap-2">
                <MessageSquare className="w-3 h-3" />
                Powered by Gemini AI
              </p>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
