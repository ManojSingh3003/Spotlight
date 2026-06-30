import React, { useState, useEffect } from 'react';
import { X, Activity, AlertTriangle, TrendingUp, ShieldAlert, Loader2, Zap } from 'lucide-react';
import type { Issue } from '../types';
import { GoogleGenAI } from '@google/genai';
import { getAIErrorMessage } from '../utils/aiError';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  issues: Issue[];
}

interface Insight {
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
  actionable_step: string;
}

export const CityPulsePanel = ({ isOpen, onClose, issues }: Props) => {
  const [loading, setLoading] = useState(false);
  const [insights, setInsights] = useState<Insight[]>([]);

  useEffect(() => {
    if (isOpen && insights.length === 0) {
      generateInsights();
    }
  }, [isOpen]);

  const generateInsights = async () => {
    setLoading(true);
    try {
      const activeIssues = issues.filter(i => i.status !== 'Closed' && i.status !== 'Resolved');
      const issueSummary = activeIssues.map(i => `- [${i.severity}] ${i.category}: ${i.description}`).join('\n');
      
      const prompt = `You are an AI City Analyst for a smart city dashboard. Analyze the following active civic issues and provide 2-3 predictive, actionable insights. Look for patterns or cascading failures.
      
Active Issues:
${issueSummary || "No active issues currently."}`;

      const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'ARRAY',
            description: 'A list of 2-3 predictive insights',
            items: {
              type: 'OBJECT',
              properties: {
                title: { type: 'STRING', description: 'Short catchy title for the insight' },
                description: { type: 'STRING', description: 'Detailed predictive analysis (1-2 sentences)' },
                severity: { type: 'STRING', enum: ['low', 'medium', 'high'] },
                actionable_step: { type: 'STRING', description: 'What the city coordinator should do immediately' }
              },
              required: ['title', 'description', 'severity', 'actionable_step']
            }
          }
        }
      });

      if (response.text) {
        setInsights(JSON.parse(response.text));
      } else {
        throw new Error("Empty response");
      }
    } catch (e: any) {
      console.error(e);
      const isQuota = getAIErrorMessage(e).includes('Quota');
      setInsights([{
        title: isQuota ? "Quota Exceeded" : "Analysis Unavailable",
        description: isQuota 
          ? "The AI feature has reached its free tier limit for the minute." 
          : "Unable to generate predictive insights at this time.",
        severity: "low",
        actionable_step: "Please try again shortly."
      }]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 w-full md:w-[28rem] bg-surface border border-border shadow-sm z-[2000] border-l border-white/10 animate-in slide-in-from-right duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] flex flex-col shadow-[0_0_40px_rgba(0,0,0,0.5)]">
      <div className="flex justify-between items-center p-6 border-b border-white/10 shrink-0">
        <div className="flex items-center space-x-3 text-primary">
          <Activity size={24} className="animate-pulse" />
          <h2 className="font-bold text-xl tracking-tight text-white">City Pulse AI</h2>
        </div>
        <button onClick={onClose} className="text-gray-400 hover:text-white bg-surface border border-border shadow-sm rounded-full p-2 hover:bg-white/10 transition-all shrink-0 active:scale-90">
          <X size={20} />
        </button>
      </div>

      <div className="p-6 overflow-y-auto flex-1 space-y-8 [&::-webkit-scrollbar]:hidden">
        <div>
          <h3 className="font-bold text-gray-400 mb-4 text-xs uppercase tracking-[0.2em]">Predictive Insights</h3>
          
          {loading ? (
             <div className="flex flex-col items-center justify-center py-12 bg-surface border border-border shadow-sm rounded-2xl border border-white/5">
                <Loader2 size={32} className="animate-spin text-primary mb-4" />
                <p className="text-sm font-medium text-gray-400">Analyzing {issues.length} data points...</p>
             </div>
          ) : (
             <div className="space-y-4">
               {insights.map((insight, idx) => (
                 <div key={idx} className="bg-surface border border-border shadow-sm rounded-2xl p-5 border border-white/10 relative overflow-hidden group hover:border-primary/30 transition-colors">
                   <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                     {insight.severity === 'high' ? <AlertTriangle size={64} className="text-red-500" /> : 
                      insight.severity === 'medium' ? <TrendingUp size={64} className="text-amber-500" /> :
                      <ShieldAlert size={64} className="text-primary" />}
                   </div>
                   
                   <div className="relative z-10">
                     <div className="flex items-center space-x-2 mb-2">
                       <span className={`w-2 h-2 rounded-full ${
                         insight.severity === 'high' ? 'bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.8)]' : 
                         insight.severity === 'medium' ? 'bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.8)]' : 
                         'bg-primary shadow-[0_0_10px_rgba(79,70,229,0.8)]'
                       }`} />
                       <h4 className="font-bold text-white text-base tracking-wide">{insight.title}</h4>
                     </div>
                     <p className="text-sm text-gray-300 leading-relaxed mb-4">{insight.description}</p>
                     
                     <div className="bg-black/40 rounded-lg p-3 border border-white/5 flex items-start space-x-2">
                       <Zap size={14} className="text-amber-400 mt-0.5 shrink-0" />
                       <span className="text-xs text-gray-400 font-medium leading-snug"><strong className="text-gray-200">Action:</strong> {insight.actionable_step}</span>
                     </div>
                   </div>
                 </div>
               ))}
             </div>
          )}
        </div>

        <div>
          <h3 className="font-bold text-gray-400 mb-4 text-xs uppercase tracking-[0.2em]">Network Status</h3>
          <div className="grid grid-cols-2 gap-4">
             <div className="bg-surface border border-border shadow-sm rounded-2xl p-4 border border-white/10 flex flex-col justify-between">
                <span className="text-xs font-semibold text-gray-400 mb-2">Active Issues</span>
                <span className="text-3xl font-bold text-white">{issues.filter(i => i.status !== 'Closed' && i.status !== 'Resolved').length}</span>
             </div>
             <div className="bg-surface border border-border shadow-sm rounded-2xl p-4 border border-white/10 flex flex-col justify-between">
                <span className="text-xs font-semibold text-gray-400 mb-2">High Severity</span>
                <span className="text-3xl font-bold text-red-500">{issues.filter(i => i.severity === 'High' && i.status !== 'Closed' && i.status !== 'Resolved').length}</span>
             </div>
             <div className="bg-surface border border-border shadow-sm rounded-2xl p-4 border border-white/10 flex flex-col justify-between col-span-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold text-gray-400">Resolved Today</span>
                  <span className="text-3xl font-bold text-green-400">{issues.filter(i => {
                    if ((i.status !== 'Closed' && i.status !== 'Resolved') || !i.updatedAt) return false;
                    const date = (i.updatedAt as any).toDate ? (i.updatedAt as any).toDate() : new Date((i.updatedAt as any).seconds * 1000);
                    return (new Date().getTime() - date.getTime()) < 86400000;
                  }).length}</span>
                </div>
             </div>
          </div>
        </div>
        
        {!loading && (
          <button 
            onClick={generateInsights}
            className="w-full bg-surface border border-border shadow-sm border border-white/10 text-white font-bold py-4 rounded-xl hover:bg-white/10 hover:border-white/20 active:scale-95 transition-all shadow-lg text-sm flex items-center justify-center tracking-wide"
          >
             <Activity size={18} className="mr-2" /> Refresh Analysis
          </button>
        )}
      </div>
    </div>
  );
};

