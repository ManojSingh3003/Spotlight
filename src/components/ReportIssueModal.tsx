import React, { useState } from 'react';
import imageCompression from 'browser-image-compression';
import { collection, addDoc, GeoPoint, query, where, getDocs, doc, setDoc, updateDoc, increment, arrayUnion } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { X, Camera, Loader2, AlertTriangle, Video } from 'lucide-react';
import toast from 'react-hot-toast';
import confetti from 'canvas-confetti';
import { getDistance } from '../utils/geo';
import { runDispatchAgent } from '../utils/aiDispatch';
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet';
import L from 'leaflet';
import { GoogleGenAI } from '@google/genai';
import { getAIErrorMessage } from '../utils/aiError';

const redIcon = new L.Icon({
  iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png`,
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/0.7.7/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  location: { lat: number; lng: number } | null;
}

export const ReportIssueModal = ({ isOpen, onClose, location }: ReportModalProps) => {
  const { user } = useAuth();
  const { theme } = useTheme();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [file, setFile] = useState<File | null>(null);
  
  const [preview, setPreview] = useState<string | null>(null);
  const [aiData, setAiData] = useState<{ category: string; severity: string; description: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [triageStatus, setTriageStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  const [duplicateIssue, setDuplicateIssue] = useState<any | null>(null);
  const [refinedLocation, setRefinedLocation] = useState<{lat: number, lng: number} | null>(null);

  React.useEffect(() => {
    if (location && !refinedLocation) {
      setRefinedLocation(location);
    }
  }, [location, refinedLocation]);

  if (!isOpen) return null;

  const generateImageHash = async (file: File) => {
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      
      try {
        const hash = await generateImageHash(selectedFile);
        const savedHashes = JSON.parse(sessionStorage.getItem('uploadedHashes') || '[]');
        if (savedHashes.includes(hash)) {
          toast.error("Exact duplicate file detected. Upload rejected.", { icon: "🛡️" });
          return;
        }
        sessionStorage.setItem('uploadedHashes', JSON.stringify([...savedHashes, hash]));
      } catch (err) {
        console.error("Hashing failed", err);
      }

      setFile(selectedFile);
      setPreview(URL.createObjectURL(selectedFile));
      setStep(2);
      if (selectedFile.type.startsWith('video/')) {
        processVideo(selectedFile);
      } else {
        processImage(selectedFile);
      }
    }
  };

  const processVideo = async (videoFile: File) => {
    setLoading(true);
    setError(null);
    setTriageStatus("Extracting video frame...");
    try {
      const url = URL.createObjectURL(videoFile);
      const video = document.createElement('video');
      video.src = url;
      video.muted = true;
      video.playsInline = true;
      
      await new Promise((resolve, reject) => {
        video.onloadedmetadata = () => {
          video.currentTime = Math.min(1, video.duration / 2);
        };
        video.onseeked = () => resolve(true);
        video.onerror = () => reject(new Error("Failed to load video"));
      });

      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error("Canvas context missing");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const base64 = canvas.toDataURL('image/jpeg', 0.8);
      
      setTriageStatus("AI analyzing video frame...");
      const geminiData = await analyzeWithGemini(base64);
      if (geminiData.isCivicIssue === false) {
        throw new Error(geminiData.description || "The uploaded video does not appear to show a valid civic issue.");
      }
      setAiData({ ...geminiData, imageUrl: base64 });
      setStep(3);
    } catch (err: any) {
      toast.error(getAIErrorMessage(err));
    } finally {
      setLoading(false);
      setTriageStatus(null);
    }
  };

  const processImage = async (imageFile: File) => {
    setLoading(true);
    setError(null);
    try {
      const compressedFile = await imageCompression(imageFile, { maxSizeMB: 0.3, maxWidthOrHeight: 800, useWebWorker: false });
      
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(compressedFile);
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
      });

      const geminiData = await analyzeWithGemini(base64);
      if (geminiData.isCivicIssue === false) {
        throw new Error(geminiData.description || "The uploaded image does not appear to be a valid civic issue.");
      }
      setAiData({ ...geminiData, imageUrl: base64 });
      setStep(3);
    } catch (err: any) {
      setError(getAIErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const analyzeWithGemini = async (base64String: string) => {
    const mimeType = base64String.substring(base64String.indexOf(':') + 1, base64String.indexOf(';'));
    const base64Data = base64String.split(',')[1];
    
    const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [{
        role: 'user',
        parts: [
          { text: "Analyze this image (which may be a still frame from a user's video). First, determine if it depicts a valid civic infrastructure issue (like a pothole, broken streetlight, graffiti, trash, etc.) or just a random photo." },
          {
            inlineData: {
              mimeType: mimeType || "image/jpeg",
              data: base64Data
            }
          }
        ]
      }],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            isCivicIssue: { type: "BOOLEAN" },
            category: { type: "STRING", enum: ["Sanitation", "Roadway", "Utility", "Other", "None"] },
            severity: { type: "STRING", enum: ["Low", "Medium", "High", "None"] },
            description: { type: "STRING" }
          },
          required: ["isCivicIssue", "category", "severity", "description"]
        }
      }
    });
    
    if (response.text) {
      return JSON.parse(response.text);
    } else {
      throw new Error(`API Error: Empty response`);
    }
  };

  const analyzeDuplicateWithGemini = async (newBase64: string, newDesc: string, existingIssues: any[]) => {
    const mimeType = newBase64.substring(newBase64.indexOf(':') + 1, newBase64.indexOf(';'));
    const base64Data = newBase64.split(',')[1];
    
    const promptText = `
      You are an AI City Coordinator Agent responsible for triaging civic issues. 
      A user just reported a new issue. Here is the photo they took, and their description: "${newDesc}".
      
      Here are the currently active issues within a 500-meter radius of their location:
      ${existingIssues.map((i, index) => `[Option ${index}]: ID: ${i.id} | Desc: "${i.description}"`).join('\n')}
      
      Your job is to decide if this new photo/report is a duplicate of one of the active issues.
    `;

    try {
      const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [{
          role: 'user',
          parts: [
            { text: promptText },
            {
              inlineData: {
                mimeType: mimeType || "image/jpeg",
                data: base64Data
              }
            }
          ]
        }],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              isDuplicate: { type: "BOOLEAN" },
              duplicateId: { type: "STRING", description: "ID of the duplicate issue, or empty string" },
              reasoning: { type: "STRING" }
            },
            required: ["isDuplicate", "duplicateId", "reasoning"]
          }
        }
      });
      
      if (response.text) {
        return JSON.parse(response.text);
      } else {
        throw new Error("Empty response");
      }
    } catch(e) {
      console.error("Failed to parse Gemini duplicate response", e);
      return { isDuplicate: false, duplicateId: null, reasoning: "" };
    }
  };

  const handleInitialSubmit = async () => {
    if (!aiData || !user || !location) return;
    
    if (!aiData.category || !aiData.severity || !aiData.description || aiData.description.trim().length === 0) {
      setError("AI failed to extract required fields. Please try taking the photo again.");
      return;
    }

    setLoading(true);
    try {
      // 1. Fetch active issues of same category
      const q = query(
        collection(db, 'issues'), 
        where('category', '==', aiData.category),
        where('status', 'in', ['Reported', 'Verified', 'Reopened'])
      );
      
      const snap = await getDocs(q);
      const issues = snap.docs.map(d => ({ id: d.id, ...d.data() } as any));
      
      // 2. Find nearby issues within 500 meters (0.5 km)
      const nearbyIssues = issues.filter(issue => {
        if (!issue.location) return false;
        const dist = getDistance(location.lat, location.lng, issue.location.latitude, issue.location.longitude);
        return dist <= 0.5;
      });
      
      let foundDuplicate = null;
      
      if (nearbyIssues.length > 0) {
        const base64 = (aiData as any).imageUrl;
        const triageResult = await analyzeDuplicateWithGemini(base64, aiData.description, nearbyIssues);
        
        if (triageResult.isDuplicate && triageResult.duplicateId) {
           const match = nearbyIssues.find(i => i.id === triageResult.duplicateId);
           if (match) {
             setDuplicateIssue({ ...match, aiReasoning: triageResult.reasoning });
             setStep(4);
             setLoading(false);
             setTriageStatus(null);
             return;
           }
        }
      }
      
      setTriageStatus(null);
      await createNewIssue();
    } catch(err) {
      console.error(err);
      setTriageStatus(null);
      await createNewIssue(); // fallback
    }
  };

  const createNewIssue = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const finalLoc = refinedLocation || location;
      const newIssueData = {
        reporterId: user.uid,
        imageUrl: (aiData as any).imageUrl,
        location: new GeoPoint(finalLoc!.lat, finalLoc!.lng),
        category: aiData!.category,
        severity: aiData!.severity,
        description: aiData!.description,
        status: "Reported",
        verificationCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        subscribedUserIds: [user.uid]
      };
      const newIssueDoc = await addDoc(collection(db, 'issues'), newIssueData);
      
      if (aiData!.severity === 'High') {
        // Fire and forget dispatch agent for High Severity issues
        runDispatchAgent({ id: newIssueDoc.id, ...newIssueData } as any);
      }
      
      await updateDoc(doc(db, 'users', user.uid), {
        reputationPoints: increment(10)
      });

      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#2563EB', '#059669', '#FCD34D']
      });
      toast.success("Issue reported successfully! +10 Reputation Points.");
      
      onClose();
      resetState();
    } catch (error: any) {
      console.error(error);
      toast.error(getAIErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyExisting = async () => {
    if (!user || !duplicateIssue) return;
    setLoading(true);
    try {
      // If the user was the one who originally reported this, don't let them verify it again.
      // And penalize them for spam!
      if (duplicateIssue.reporterId === user.uid) {
        await updateDoc(doc(db, 'users', user.uid), {
          reputationPoints: increment(-5)
        });
        toast("Spam detected! -5 Reputation Points.", { icon: "🚨" });
        onClose();
        resetState();
        return;
      }

      const verificationId = `${duplicateIssue.id}_${user.uid}`;
      await setDoc(doc(db, 'verifications', verificationId), {
        issueId: duplicateIssue.id,
        userId: user.uid,
        createdAt: new Date()
      });
      
      await updateDoc(doc(db, 'issues', duplicateIssue.id), {
        verificationCount: increment(1),
        status: duplicateIssue.status === 'Reported' ? 'Verified' : duplicateIssue.status,
        additionalImages: arrayUnion((aiData as any).imageUrl),
        subscribedUserIds: arrayUnion(user.uid)
      });
      
      await updateDoc(doc(db, 'users', user.uid), {
        reputationPoints: increment(5)
      });
      
      if (duplicateIssue.reporterId) {
        await addDoc(collection(db, 'notifications'), {
          userId: duplicateIssue.reporterId,
          issueId: duplicateIssue.id,
          title: "Issue Verified",
          message: "Someone nearby verified your reported issue!",
          read: false,
          createdAt: new Date(),
          type: 'system',
          imageUrl: (aiData as any).imageUrl || duplicateIssue.imageUrl,
          issueCategory: duplicateIssue.category
        });
      }

      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#059669', '#34D399']
      });
      toast.success("Thanks for verifying instead! +5 Points.");
      
      onClose();
      resetState();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const resetState = () => {
    setStep(1);
    setFile(null);
    setAiData(null);
    setDuplicateIssue(null);
    setRefinedLocation(location);
    setTriageStatus(null);
  };

  const DraggableMarker = () => {
    const markerRef = React.useRef<L.Marker>(null);
    const eventHandlers = React.useMemo(
      () => ({
        dragend() {
          const marker = markerRef.current;
          if (marker != null && location) {
            const newPos = marker.getLatLng();
            const dist = getDistance(location.lat, location.lng, newPos.lat, newPos.lng);
            if (dist > 0.5) { // 500m restriction
              toast.error("You can only mark an issue within 500m of your physical location.", { id: 'drag-error' });
              marker.setLatLng(refinedLocation || location);
            } else {
              setRefinedLocation({ lat: newPos.lat, lng: newPos.lng });
            }
          }
        },
      }),
      [location, refinedLocation]
    );

    return (
      <Marker
        draggable={true}
        eventHandlers={eventHandlers}
        position={refinedLocation || location!}
        ref={markerRef}
        icon={redIcon}
      />
    );
  };

  return (
    <div className="fixed inset-0 z-[2000] bg-black/60 backdrop-blur-sm flex flex-col justify-end md:justify-center md:items-center p-0 md:p-4 animate-in fade-in duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]">
      <div className="bg-surface border border-border shadow-sm w-full md:max-w-2xl md:rounded-3xl rounded-t-3xl shadow-[0_20px_60px_rgb(0,0,0,0.4)] flex flex-col max-h-[90vh] overflow-hidden animate-in slide-in-from-bottom-8 md:slide-in-from-bottom-4 duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]">
        
        {/* Sticky Header */}
        <div className="flex justify-between items-center p-5 border-b border-border bg-surface-glass-light shrink-0 z-10">
          <h2 className="font-bold text-xl text-text-main tracking-tight">Report an Issue</h2>
          <button onClick={onClose} className="text-text-sec hover:text-text-main bg-surface hover:bg-surface-hover rounded-full p-2 transition-colors shrink-0 active:scale-90 border border-border">
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-4 md:p-6 flex-1 flex flex-col">
          {step === 1 && (
            <div className="flex flex-col items-center justify-center py-10">
              <label className="bg-primary text-white px-6 py-5 rounded-2xl flex items-center space-x-3 cursor-pointer w-full justify-center shadow-lg shadow-indigo-500/20 active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-indigo-600">
              <Camera size={26} />
              <Video size={26} className="ml-1 opacity-75" />
              <span className="font-bold text-lg">Upload Photo or Video</span>
              <input type="file" accept="image/*,video/*" className="hidden" onChange={handleFileChange} />
            </label>
          </div>
        )}
        {step === 2 && (
          <div className="flex flex-col items-center justify-center py-8">
             {preview && file?.type.startsWith('video/') ? (
               <video src={preview} autoPlay muted loop playsInline className="w-full h-48 object-contain rounded-lg mb-4 opacity-50" />
             ) : preview ? (
               <img src={preview} alt="Preview" className="w-full h-48 object-contain rounded-lg mb-4 opacity-50" />
             ) : null}
             {loading && (
               <>
                 <Loader2 size={32} className="animate-spin text-primary mb-2" />
                 <p className="text-text-sec font-medium">Spotlight AI is analyzing the scene...</p>
               </>
             )}
             {error && (
               <div className="flex flex-col items-center space-y-4">
                 <p className="text-status-red mt-2 text-center font-medium px-4">{error}</p>
                 <button onClick={() => { setStep(1); setError(null); }} className="px-4 py-2 bg-card border border-border rounded-full text-sm font-bold text-text-main hover:bg-surface-hover shadow-sm transition-colors">Try Different Photo</button>
               </div>
             )}
          </div>
        )}
        {step === 3 && aiData && (
          <div className="flex flex-col space-y-4">
            <h2 className="text-xl font-bold">Review & Confirm</h2>
            {preview && file?.type.startsWith('video/') ? (
              <video src={preview} autoPlay muted loop playsInline className="w-full h-48 object-contain rounded-lg" />
            ) : preview ? (
              <img src={preview} alt="Preview" className="w-full h-48 object-contain rounded-lg" />
            ) : null}
            <div className="flex space-x-2 mb-2">
              <span className="bg-primary/20 text-primary text-xs font-semibold px-2.5 py-0.5 rounded border border-primary/30">{aiData.category}</span>
              <span className={`text-xs font-semibold px-2.5 py-0.5 rounded border ${
                aiData.severity === 'High' ? 'bg-status-red/20 text-status-red border-status-red/30' :
                aiData.severity === 'Medium' ? 'bg-status-amber/20 text-status-amber border-status-amber/30' :
                'bg-status-green/20 text-status-green border-status-green/30'
              }`}>{aiData.severity} Severity</span>
            </div>
            <div className="h-40 w-full rounded-lg overflow-hidden border border-border relative z-0 mb-1 shrink-0">
              {location && (
                <MapContainer center={location} zoom={16} style={{ height: '100%', width: '100%' }}>
                  <TileLayer url={`https://{s}.basemaps.cartocdn.com/${theme === 'dark' ? 'dark_all' : 'light_all'}/{z}/{x}/{y}{r}.png`} />
                  <DraggableMarker />
                </MapContainer>
              )}
            </div>
            <p className="text-[10px] text-text-sec text-center mb-3 leading-tight font-medium">Drag the pin to precisely mark the issue (max 500m).</p>
            <textarea 
              className="w-full p-4 bg-surface border border-border rounded-2xl text-sm text-text-main focus:bg-card focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all shadow-inner shrink-0 leading-relaxed placeholder-text-muted"
              value={aiData.description} onChange={(e) => setAiData({...aiData, description: e.target.value})} rows={3}
            />
            {error && <p className="text-status-red text-sm font-medium">{error}</p>}
            <button onClick={handleInitialSubmit} disabled={loading} className="w-full bg-primary text-white font-bold py-3.5 rounded-full shadow-lg shadow-indigo-500/30 hover:bg-indigo-600 active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] disabled:opacity-50 flex flex-col justify-center items-center h-14">
              {loading ? (
                <div className="flex items-center space-x-2">
                  <Loader2 size={18} className="animate-spin" />
                  <span className="text-sm font-medium">{triageStatus || 'Posting...'}</span>
                </div>
              ) : 'Confirm & Post'}
            </button>
          </div>
        )}
        {step === 4 && duplicateIssue && (
          <div className="flex flex-col space-y-4">
            <div className="flex items-center space-x-2 text-amber-600 mb-2">
              <AlertTriangle size={24} className="text-amber-500" />
              <h2 className="text-xl font-bold">Duplicate Detected by AI</h2>
            </div>
            <p className="text-sm text-text-sec">Our Triage Agent determined this might be a duplicate issue.</p>
            
            {duplicateIssue.aiReasoning && (
              <div className="bg-status-amber/10 p-3 rounded-xl border border-status-amber/20">
                <p className="text-xs font-semibold text-status-amber mb-1">AI Triage Reasoning:</p>
                <p className="text-xs text-status-amber/80 italic">"{duplicateIssue.aiReasoning}"</p>
              </div>
            )}
            
            <div className="bg-card border border-border rounded-xl p-3 flex space-x-3">
              <img src={duplicateIssue.imageUrl} className="w-16 h-16 rounded-lg object-cover shrink-0" alt="Duplicate" />
              <div className="flex-1 min-w-0">
                 <div className="flex justify-between items-start">
                   <p className="font-semibold text-sm text-text-main truncate">{duplicateIssue.category}</p>
                   <span className="text-xs font-bold text-status-amber bg-status-amber/10 border border-status-amber/20 px-1.5 py-0.5 rounded ml-2 shrink-0">{duplicateIssue.status}</span>
                 </div>
                 <p className="text-xs text-text-sec mt-1 line-clamp-2">{duplicateIssue.description}</p>
                 <p className="text-xs font-bold text-primary mt-1">{duplicateIssue.verificationCount} verifications</p>
              </div>
            </div>

            <div className="space-y-3 mt-4">
              <button 
                onClick={handleVerifyExisting} 
                disabled={loading} 
                className="w-full bg-status-amber text-white font-bold py-3.5 rounded-full shadow-[0_4px_15px_rgba(var(--color-status-amber),0.3)] hover:opacity-90 active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] disabled:opacity-50 flex justify-center items-center"
              >
                {loading ? <Loader2 size={20} className="animate-spin mx-auto" /> : 
                  (duplicateIssue.reporterId === user?.uid ? 'Got it (I already reported this)' : 'Yes, Verify this instead (+5 pts)')}
              </button>
              {duplicateIssue.reporterId !== user?.uid && (
                <button 
                  onClick={createNewIssue} 
                  disabled={loading} 
                  className="w-full bg-card text-text-main border border-border font-bold py-3.5 rounded-full shadow-sm hover:bg-surface-hover active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] disabled:opacity-50"
                >
                  No, this is a different issue
                </button>
              )}
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};
