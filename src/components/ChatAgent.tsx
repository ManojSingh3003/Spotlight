import React, { useState, useEffect, useRef } from 'react';
import { MessageCircle, X, Send, Loader2, Mic } from 'lucide-react';
import toast from 'react-hot-toast';
import { useGeolocation } from '../hooks/useGeolocation';
import { collection, query, getDocs, where } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { Issue } from '../types';
import { getDistance } from '../utils/geo';
import { GoogleGenAI } from '@google/genai';
import { getAIErrorMessage } from '../utils/aiError';
import ReactMarkdown from 'react-markdown';

export const ChatAgent = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<{role: 'user' | 'model', text: string}[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const { coords } = useGeolocation();
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTo({
        top: messagesContainerRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [messages]);

  const startListening = () => {
    // @ts-ignore
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error("Voice input is not supported in this browser.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    
    recognition.onstart = () => setIsListening(true);
    
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput(prev => prev + (prev ? ' ' : '') + transcript);
    };
    
    recognition.onerror = (event: any) => {
      console.error(event.error);
      setIsListening(false);
      if (event.error === 'not-allowed') {
        toast.error("Microphone access denied.");
      }
    };
    
    recognition.onend = () => setIsListening(false);
    
    recognition.start();
  };

  const handleSend = async () => {
    if (!input.trim() || loading) return;
    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setLoading(true);

    try {
      const q = query(collection(db, 'issues'), where('status', 'in', ['Reported', 'Verified', 'Reopened']));
      const snap = await getDocs(q);
      const allIssues = snap.docs.map(d => ({ id: d.id, ...d.data() } as Issue));
      
      const nearbyIssues = coords ? allIssues.filter(issue => {
        if (!issue.location) return false;
        return getDistance(coords.lat, coords.lng, issue.location.latitude, issue.location.longitude) <= 5.0; // within 5km
      }) : allIssues.slice(0, 50);

      const contextStr = nearbyIssues.map(i => `[Category: ${i.category}, Status: ${i.status}, Desc: ${i.description}]`).join('\n');

      const systemInstruction = `
        You are the Spotlight AI Neighborhood Watch Assistant. 
        Answer the user's questions about civic issues in their area based ONLY on the following active issues:
        ${contextStr || 'No active issues found nearby.'}
        Keep your answers concise, helpful, and friendly.
      `;

      const contents = messages.map(m => ({
        role: m.role,
        parts: [{ text: m.text }]
      }));
      contents.push({ role: 'user', parts: [{ text: userMsg }] });

      const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: contents,
        config: {
          systemInstruction: { parts: [{ text: systemInstruction }] }
        }
      });

      if (response.text) {
        setMessages(prev => [...prev, { role: 'model', text: response.text as string }]);
      } else {
        throw new Error("Empty AI response");
      }
    } catch (err: any) {
      setMessages(prev => [...prev, { role: 'model', text: getAIErrorMessage(err) }]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) {
    return (
      <button 
        onClick={() => setIsOpen(true)}
        className="absolute bottom-6 left-4 md:bottom-6 md:left-6 bg-surface border border-border shadow-sm border border-primary/40 text-primary hover:text-white p-4 rounded-full shadow-[0_0_30px_rgba(79,70,229,0.3)] hover:bg-primary hover:scale-105 active:scale-95 transition-all z-[1000] flex items-center justify-center"
      >
        <MessageCircle size={28} />
      </button>
    );
  }

  return (
    <div className="absolute bottom-6 left-4 md:bottom-6 md:left-6 w-80 md:w-96 h-[500px] max-h-[70vh] bg-surface border border-border shadow-sm rounded-3xl flex flex-col z-[1000] overflow-hidden animate-in fade-in slide-in-from-bottom-8 shadow-[0_0_40px_rgba(0,0,0,0.5)] border border-white/10">
      <div className="bg-surface border border-border shadow-sm p-4 flex justify-between items-center text-white border-b border-white/5">
        <div>
          <h3 className="font-bold tracking-wide">Neighborhood AI</h3>
          <p className="text-xs text-gray-400">Ask about civic issues nearby</p>
        </div>
        <button onClick={() => setIsOpen(false)} className="hover:bg-white/10 p-2 rounded-full transition-colors"><X size={20}/></button>
      </div>
      
      <div ref={messagesContainerRef} className="flex-1 overflow-y-auto p-4 space-y-4 [&::-webkit-scrollbar]:hidden">
        {messages.length === 0 && (
          <div className="text-center text-gray-400 text-sm mt-10 p-4 bg-surface border border-border shadow-sm rounded-2xl border border-white/5 mx-4">
            Hi! I'm your Spotlight AI. Ask me about potholes, streetlights, or any other issues reported around here.
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] p-3.5 rounded-2xl text-sm break-words ${m.role === 'user' ? 'bg-primary text-white rounded-tr-sm shadow-[0_0_15px_rgba(79,70,229,0.3)] whitespace-pre-wrap' : 'bg-surface border border-border shadow-sm text-gray-200 rounded-tl-sm border border-white/10'}`}>
              {m.role === 'model' ? (
                <div className="prose prose-sm prose-invert max-w-none text-current prose-p:leading-snug prose-headings:text-current">
                  <ReactMarkdown>
                    {m.text}
                  </ReactMarkdown>
                </div>
              ) : (
                m.text
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
             <div className="bg-surface border border-border shadow-sm border border-white/10 text-gray-300 p-3 rounded-2xl rounded-tl-sm flex items-center space-x-2">
               <Loader2 size={16} className="animate-spin text-primary" />
               <span className="text-xs">Thinking...</span>
             </div>
          </div>
        )}
      </div>

      <div className="p-4 bg-surface border border-border shadow-sm border-t border-white/5 flex items-center space-x-3">
        <div className="relative flex items-center justify-center">
          {isListening && (
            <>
              <span className="absolute inset-0 rounded-full bg-red-500 animate-ping opacity-75 duration-1000"></span>
              <span className="absolute inset-[-4px] rounded-full bg-red-400 animate-pulse opacity-50"></span>
            </>
          )}
          <button 
            onClick={startListening} 
            className={`relative p-2 rounded-full transition-all duration-300 shrink-0 z-10 ${isListening ? 'bg-red-500 text-white shadow-[0_0_15px_rgba(239,68,68,0.5)] scale-110' : 'text-gray-400 hover:text-white bg-surface border border-border shadow-sm border border-white/5 hover:bg-white/10'}`}
            title="Speak (Multilingual)"
          >
            <Mic size={18} />
          </button>
        </div>
        <input 
          type="text" 
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          placeholder="Ask about nearby issues..."
          className="flex-1 bg-black/40 text-white text-sm rounded-full px-5 py-2.5 outline-none focus:ring-1 focus:ring-primary border border-white/10 placeholder-gray-500"
        />
        <button onClick={handleSend} disabled={!input.trim() || loading} className="bg-primary text-white p-2.5 rounded-full disabled:opacity-30 disabled:scale-100 hover:bg-primary-hover active:scale-95 transition-all shadow-[0_0_15px_rgba(79,70,229,0.4)]">
          <Send size={18} className="ml-0.5" />
        </button>
      </div>
    </div>
  );
};
