import React, { useState, useEffect } from 'react';
import { collection, query, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { Issue } from '../types';
import { BarChart3, TrendingUp, AlertTriangle, Lightbulb, Loader2, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { GoogleGenAI } from '@google/genai';
import { motion } from 'motion/react';
import { getAIErrorMessage } from '../utils/aiError';
import ReactMarkdown from 'react-markdown';
import { useGeolocation } from '../hooks/useGeolocation';
import { reverseGeocode } from '../utils/geo';
import { Download } from 'lucide-react';

export const InsightsPage = () => {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [aiReport, setAiReport] = useState<string | null>(null);
  const [downloadingPDF, setDownloadingPDF] = useState(false);
  const [placeName, setPlaceName] = useState<string>('Loading location...');
  const { coords } = useGeolocation();

  useEffect(() => {
    if (coords) {
      reverseGeocode(coords.lat, coords.lng).then(setPlaceName);
    }
  }, [coords]);

  const handleDownloadPDF = async () => {
    setDownloadingPDF(true);
    try {
      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        toast.error("Please allow popups to download the PDF");
        return;
      }
      
      const markdownHtml = document.getElementById('pdf-content')?.innerHTML || '';
      
      const htmlContent = `
        <!DOCTYPE html>
        <html>
          <head>
            <title>Spotlight_Predictive_Report</title>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; padding: 40px; color: #000; background: #fff; }
              h1, h2, h3 { color: #111; font-weight: bold; }
              h1 { font-size: 24px; margin-bottom: 8px; margin-top: 0; }
              h2 { font-size: 20px; color: #2563eb; margin-bottom: 16px; margin-top: 0; }
              .meta { display: flex; justify-content: space-between; font-size: 14px; background: #f9fafb; padding: 16px; border-radius: 8px; margin-bottom: 24px; }
              .meta p { margin: 4px 0; }
              .meta strong { color: #374151; font-weight: 600; }
              .content { font-size: 14px; line-height: 1.6; color: #333; }
              .content strong { color: #000; font-weight: 700; }
              .content h1, .content h2, .content h3 { margin-top: 24px; margin-bottom: 12px; }
              .content ul { padding-left: 24px; margin-bottom: 16px; }
              .content li { margin-bottom: 4px; }
              .content p { margin-bottom: 16px; }
              .content a { color: #2563eb; text-decoration: none; }
              .footer { margin-top: 48px; padding-top: 24px; border-top: 1px solid #e5e7eb; text-align: center; font-size: 12px; color: #6b7280; }
              
              /* Force background colors to print */
              * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
              
              @media print {
                body { padding: 0; }
              }
            </style>
          </head>
          <body>
            <div style="border-bottom: 2px solid #e5e7eb; padding-bottom: 24px; margin-bottom: 24px;">
              <h1>Spotlight Civic Intelligence</h1>
              <h2>Predictive Impact Analysis Report</h2>
              <div class="meta">
                <div>
                  <p><strong>Date & Time generated:</strong></p>
                  <p>${new Date().toLocaleString()}</p>
                </div>
                <div>
                  <p><strong>Generation Location:</strong></p>
                  <p>${placeName}</p>
                </div>
              </div>
            </div>
            <div class="content">
              ${markdownHtml}
            </div>
            <div class="footer">
              Generated securely by Spotlight AI Engine
            </div>
            <script>
              window.onload = () => {
                setTimeout(() => {
                  window.print();
                  // Optional: Close window after printing, but leaving it open allows the user to re-print or save if they cancel.
                }, 300);
              };
            </script>
          </body>
        </html>
      `;
      
      printWindow.document.write(htmlContent);
      printWindow.document.close();
      
    } catch (error) {
      console.error(error);
      toast.error("Failed to generate PDF");
    } finally {
      setDownloadingPDF(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const q = query(collection(db, 'issues'), orderBy('createdAt', 'desc'));
      const snap = await getDocs(q);
      const data = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Issue));
      setIssues(data);
    } catch (error) {
      toast.error('Failed to fetch city data.');
    } finally {
      setLoading(false);
    }
  };

  const generatePredictiveInsights = async () => {
    if (issues.length === 0) {
      toast.error('No data available to analyze.');
      return;
    }
    
    setGenerating(true);
    try {
      // Create a compact summary for the AI
      const summaryData = issues.map(i => `[Cat: ${i.category}, Sev: ${i.severity}, Status: ${i.status}]`).join('\n');
      
      const promptText = `
        You are a highly advanced AI Urban Planner and Predictive Analytics Engine for a city infrastructure platform.
        Analyze the following recent civic issue reports (Category, Severity, Status) from across the city:
        
        ${summaryData}
        
        Based on this data, provide a professional "Predictive Insights & Impact Report". 
        Include:
        1. Current high-risk areas or repeating patterns (e.g. are there too many high severity road issues?).
        2. Predictive Maintenance Warnings: What infrastructure is likely to fail next if trends continue?
        3. Strategic recommendations for city coordinators to improve resolution times.
        
        Format the response in clean, professional markdown with emojis and clear sections.
      `;

      const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: promptText,
      });

      if (response.text) {
        setAiReport(response.text);
        toast.success('Predictive Insights Generated!');
      } else {
        throw new Error("Empty response");
      }
    } catch (err: any) {
      toast.error(getAIErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  if (loading) {

    return (
      <div className="h-full flex items-center justify-center bg-surface">
        <Loader2 size={48} className="animate-spin text-primary" />
      </div>
    );
  }

  const resolvedCount = issues.filter(i => i.status === 'Resolved' || i.status === 'Closed').length;
  const highSeverityCount = issues.filter(i => i.severity === 'High' && i.status !== 'Closed').length;
  const verifiedCount = issues.filter(i => i.status === 'Verified').length;

  const containerVariants: any = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 }
    }
  };

  const itemVariants: any = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 100, damping: 20 } }
  };

  return (
    <div className="h-full overflow-y-auto bg-surface p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6 pb-24">
        
        {/* Header */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col md:flex-row justify-between items-start md:items-center bg-surface border border-border shadow-sm p-6 rounded-2xl"
        >
          <div>
            <h1 className="text-3xl font-extrabold text-text-main tracking-tight flex items-center">
              <BarChart3 className="mr-3 text-primary" size={32} />
              City Impact Dashboard
            </h1>
            <p className="text-text-sec mt-1">Real-time infrastructure analytics and predictive AI insights.</p>
          </div>
          <button 
            onClick={fetchData} 
            className="mt-4 md:mt-0 p-2 text-text-sec hover:text-primary bg-card hover:bg-surface-hover rounded-full transition-colors border border-border"
            title="Refresh Data"
          >
            <RefreshCw size={20} />
          </button>
        </motion.div>

        {/* Quick Stats Grid */}
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-4 gap-4"
        >
          <motion.div variants={itemVariants} className="bg-surface border border-border shadow-sm p-5 rounded-2xl flex flex-col justify-between group hover:border-primary/50 transition-colors">
            <div className="text-text-sec text-sm font-semibold mb-2">Total Reports</div>
            <div className="text-4xl font-black text-text-main group-hover:text-primary transition-colors">{issues.length}</div>
          </motion.div>
          <motion.div variants={itemVariants} className="bg-surface border border-border shadow-sm p-5 rounded-2xl flex flex-col justify-between group hover:border-status-green/50 transition-colors">
            <div className="text-status-green text-sm font-semibold mb-2 flex items-center">
              <TrendingUp size={16} className="mr-1" /> Resolved Issues
            </div>
            <div className="text-4xl font-black text-status-green group-hover:drop-shadow-[0_0_10px_rgba(var(--color-status-green),0.5)] transition-all">{resolvedCount}</div>
          </motion.div>
          <motion.div variants={itemVariants} className="bg-surface border border-border shadow-sm p-5 rounded-2xl flex flex-col justify-between group hover:border-status-amber/50 transition-colors">
            <div className="text-status-amber text-sm font-semibold mb-2">Verified (Action Needed)</div>
            <div className="text-4xl font-black text-status-amber group-hover:drop-shadow-[0_0_10px_rgba(var(--color-status-amber),0.5)] transition-all">{verifiedCount}</div>
          </motion.div>
          <motion.div variants={itemVariants} className="bg-surface border border-border shadow-sm p-5 rounded-2xl flex flex-col justify-between group hover:border-status-red/50 transition-colors">
            <div className="text-status-red text-sm font-semibold mb-2 flex items-center">
              <AlertTriangle size={16} className="mr-1" /> Active High Severity
            </div>
            <div className="text-4xl font-black text-status-red group-hover:drop-shadow-[0_0_10px_rgba(var(--color-status-red),0.5)] transition-all">{highSeverityCount}</div>
          </motion.div>
        </motion.div>

        {/* AI Predictive Generator Section */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className="relative bg-card rounded-2xl shadow-lg border border-border p-8 overflow-hidden group hover:border-primary/50 transition-colors"
        >
          {/* Ambient Glow */}
          <div className="absolute -top-40 -right-40 w-96 h-96 bg-primary/20 rounded-full blur-[100px] pointer-events-none group-hover:bg-primary/30 transition-colors" />
          
          <div className="absolute top-0 right-0 -mt-8 -mr-8 opacity-[0.03]">
            <Lightbulb size={200} />
          </div>
          <div className="relative z-10 max-w-2xl">
            <h2 className="text-2xl font-bold mb-2 flex items-center text-text-main">
              <span className="bg-primary/20 p-2 rounded-lg mr-3 shadow-[0_0_15px_var(--color-primary)]">
                <Lightbulb size={24} className="text-primary" />
              </span>
              AI Urban Planner
            </h2>
            <p className="text-text-sec mb-6 leading-relaxed">
              Generate a predictive analysis report based on current city data. The AI will identify patterns, forecast potential infrastructure failures, and provide strategic recommendations.
            </p>
            <button 
              onClick={generatePredictiveInsights}
              disabled={generating}
              className="bg-primary text-white px-6 py-3 rounded-xl font-bold shadow-[0_4px_20px_rgba(0,0,0,0.5)] hover:bg-primary-hover hover:shadow-[0_4px_25px_var(--color-primary)] hover:-translate-y-0.5 active:scale-95 transition-all disabled:opacity-50 flex items-center"
            >
              {generating ? (
                <><Loader2 size={20} className="animate-spin mr-2" /> Analyzing City Data...</>
              ) : (
                <>Generate Predictive Report</>
              )}
            </button>
          </div>
        </motion.div>

        {/* AI Report Output */}
        {aiReport && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-surface border border-border shadow-sm p-6 md:p-8 rounded-2xl shadow-sm border border-primary/30"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 border-b border-border pb-4 gap-4">
              <h3 className="text-xl font-bold text-primary">Predictive Impact Analysis</h3>
              <button 
                onClick={handleDownloadPDF}
                disabled={downloadingPDF}
                className="flex items-center justify-center space-x-2 bg-surface-hover border border-border px-4 py-2 rounded-lg text-sm font-medium hover:text-primary transition-colors disabled:opacity-50"
              >
                {downloadingPDF ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
                <span>{downloadingPDF ? 'Generating...' : 'Download PDF'}</span>
              </button>
            </div>
            
            <div id="pdf-content" className="prose prose-invert max-w-none text-text-main prose-headings:text-primary prose-a:text-blue-400">
              <ReactMarkdown>{aiReport}</ReactMarkdown>
            </div>
          </motion.div>
        )}

      </div>
    </div>
  );
};
