import React, { useState, useEffect } from 'react';
import type { Issue, Comment } from '../types';
import { X, ThumbsUp, ThumbsDown, CheckCircle, Send, AlertTriangle, Camera } from 'lucide-react';
import imageCompression from 'browser-image-compression';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { doc, setDoc, updateDoc, increment, getDoc, collection, query, where, orderBy, getDocs, addDoc, deleteDoc, arrayUnion } from 'firebase/firestore';
import { db } from '../config/firebase';
import toast from 'react-hot-toast';
import { getDistance } from '../utils/geo';
import { runDispatchAgent } from '../utils/aiDispatch';

interface Props {
  issue: Issue | null;
  userLocation?: { lat: number; lng: number } | null;
  onClose: () => void;
}

export const IssueDetailModal = ({ issue, userLocation, onClose }: Props) => {
  const { user, role } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [showResolveInput, setShowResolveInput] = useState(false);
  const [resolveComment, setResolveComment] = useState('');
  const [resolvePreview, setResolvePreview] = useState<string | null>(null);
  const [resolveStatus, setResolveStatus] = useState<string | null>(null);
  const [hasVoted, setHasVoted] = useState(false);
  
  const [showReportForm, setShowReportForm] = useState(false);
  const [reportTag, setReportTag] = useState('');
  const [reportText, setReportText] = useState('');

  const [isEstimating, setIsEstimating] = useState(false);
  const [aiEstimate, setAiEstimate] = useState<string | null>(null);

  useEffect(() => {
    if (!issue) return;
    const fetchComments = async () => {
      try {
        const q = query(collection(db, 'comments'), where('issueId', '==', issue.id), orderBy('createdAt', 'asc'));
        const snap = await getDocs(q);
        const fetched: Comment[] = [];
        snap.forEach(doc => {
          fetched.push({ id: doc.id, ...doc.data() } as Comment);
        });
        setComments(fetched);
      } catch (err) {
        console.error("Failed to fetch comments", err);
      }
    };
    fetchComments();

    const checkVote = async () => {
      if (!issue || !user) return;
      const voteRef = doc(db, 'resolution_votes', `${issue.id}_${user.uid}`);
      const voteSnap = await getDoc(voteRef);
      if (voteSnap.exists()) {
        setHasVoted(true);
      }
    };
    checkVote();
  }, [issue, user]);

  if (!issue) return null;

  const notifySubscribers = async (title: string, message: string, type: 'status' | 'comment' | 'vote' | 'system' = 'system') => {
    try {
      const issueSnap = await getDoc(doc(db, 'issues', issue.id));
      const issueData = issueSnap.data() as Issue;
      
      let subscribers = issueData.subscribedUserIds || [];
      if (issueData.reporterId && !subscribers.includes(issueData.reporterId)) {
        subscribers.push(issueData.reporterId);
      }
      
      // Remove the acting user from subscribers so they don't notify themselves
      if (user) {
        subscribers = subscribers.filter(uid => uid !== user.uid);
      }

      const promises = subscribers.map(uid => 
        addDoc(collection(db, 'notifications'), {
          userId: uid,
          issueId: issue.id,
          title,
          message,
          read: false,
          createdAt: new Date(),
          type,
          imageUrl: issue.imageUrl,
          issueCategory: issue.category
        })
      );
      
      await Promise.all(promises);
    } catch (err) {
      console.error("Failed to notify subscribers", err);
    }
  };


  const handleVerify = async () => {
    if (!user || loading) return;
    if (issue.reporterId === user.uid) {
      toast.error("You cannot verify your own reported issue.");
      return;
    }

    if (userLocation && issue.location) {
      const dist = getDistance(userLocation.lat, userLocation.lng, issue.location.latitude, issue.location.longitude);
      if (dist > 5.0) { // 5 km restriction
        toast.error("You must be within 5km of the issue to verify it.");
        return;
      }
    }
    
    setLoading(true);
    try {
      const verificationId = `${issue.id}_${user.uid}`;
      const verificationRef = doc(db, 'verifications', verificationId);
      
      const verificationSnap = await getDoc(verificationRef);
      if (verificationSnap.exists()) {
        throw new Error("You have already verified this issue.");
      }

      await setDoc(verificationRef, {
        issueId: issue.id,
        userId: user.uid,
        createdAt: new Date()
      });
      
      const newCount = (issue.verificationCount || 0) + 1;
      const newStatus = issue.status === 'Reported' && newCount >= 3 ? 'Verified' : issue.status;
      
      await updateDoc(doc(db, 'issues', issue.id), {
        verificationCount: increment(1),
        status: newStatus,
        subscribedUserIds: arrayUnion(user.uid)
      });
      
      if (newStatus === 'Verified' && issue.status === 'Reported') {
         runDispatchAgent(issue);
      }
      
      await updateDoc(doc(db, 'users', user.uid), {
        reputationPoints: increment(5)
      });
      toast.success("Thanks for validating! +5 Points.");
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to verify.");
      toast.error(err.message || "Failed to verify.");
    } finally {
      setLoading(false);
    }
  };

  const handlePostComment = async () => {
    if (!user || !newComment.trim() || loading) return;
    setLoading(true);
    try {
      const docRef = await addDoc(collection(db, 'comments'), {
        issueId: issue.id,
        userId: user.uid,
        userName: user.displayName || 'User',
        userPhoto: user.photoURL || null,
        text: newComment,
        isOfficialResolution: false,
        createdAt: new Date()
      });
      setComments(prev => [...prev, {
        id: docRef.id, issueId: issue.id, userId: user.uid, userName: user.displayName || 'User', userPhoto: user.photoURL || '', text: newComment, isOfficialResolution: false, createdAt: { seconds: Date.now() / 1000 } as any
      }]);
      await updateDoc(doc(db, 'issues', issue.id), {
        subscribedUserIds: arrayUnion(user.uid)
      });
      
      // Notify subscribers about the new comment
      await notifySubscribers(
        "New Comment",
        `${user.displayName || 'Someone'} commented: "${newComment.substring(0, 40)}${newComment.length > 40 ? '...' : ''}"`,
        'comment'
      );
      
      setNewComment('');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const validateResolutionWithGemini = async (originalImageUrl: string, resolutionBase64: string, issueDesc: string, resolutionNote: string) => {
    let originalBase64Data = null;
    let originalMimeType = "image/jpeg";

    try {
      const response = await fetch(originalImageUrl);
      const blob = await response.blob();
      const base64Str = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      originalMimeType = base64Str.substring(base64Str.indexOf(':') + 1, base64Str.indexOf(';'));
      originalBase64Data = base64Str.split(',')[1];
    } catch (e) {
      console.warn("Could not fetch original image for Gemini validation, falling back to description only.");
    }

    const resMimeType = resolutionBase64.substring(resolutionBase64.indexOf(':') + 1, resolutionBase64.indexOf(';'));
    const resBase64Data = resolutionBase64.split(',')[1];

    const promptText = `
      You are an AI Resolution Auditor for a civic infrastructure app. A coordinator claims to have fixed an issue described as: "${issueDesc}".
      Their resolution note is: "${resolutionNote}".
      ${originalBase64Data ? 'Image 1 is the ORIGINAL issue photo. Image 2 is the PROOF of resolution photo.' : 'Image 1 is the PROOF of resolution photo.'}
      
      You must strictly cross-check the following:
      1. Does the PROOF photo logically show the completed work described in the resolution note?
      2. Does the PROOF photo logically resolve the original issue described?
      ${originalBase64Data ? '3. CRITICAL: Are Image 1 and Image 2 EXACTLY the same image, or clearly taken at the exact same moment? If so, this is FRAUD and must be rejected.\\n4. Do the images match the descriptions? If the original description says something specific but the original photo shows something else (e.g. description says "broken in half" but bench is perfectly fine), be highly suspicious and reject it.' : ''}
      
      Return a strict JSON object with:
      - 'isValid': boolean (false if it's the same image, if the fix isn't visible, or if the proof doesn't match the descriptions)
      - 'reasoning': string (detailed explanation of your analysis)
    `;

    const parts: any[] = [{ text: promptText }];
    if (originalBase64Data) {
      parts.push({ inlineData: { mimeType: originalMimeType, data: originalBase64Data } });
    }
    parts.push({ inlineData: { mimeType: resMimeType || "image/jpeg", data: resBase64Data } });

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${import.meta.env.VITE_GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseMimeType: "application/json" }
      })
    });

    if (!response.ok) {
       console.error("Gemini resolution validation failed");
       return { isValid: true, reasoning: "Fallback: AI check failed" };
    }

    const json = await response.json();
    try {
      return JSON.parse(json.candidates[0].content.parts[0].text);
    } catch(e) {
      console.error("Failed to parse Gemini validation response", e);
      return { isValid: true, reasoning: "Fallback: Parse failed" };
    }
  };

  const generateAIEstimate = async () => {
    if (!issue) return;
    setIsEstimating(true);
    setAiEstimate(null);
    try {
      let base64Data = null;
      let mimeType = "image/jpeg";
      try {
        const response = await fetch(issue.imageUrl);
        const blob = await response.blob();
        const base64Str = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        mimeType = base64Str.substring(base64Str.indexOf(':') + 1, base64Str.indexOf(';'));
        base64Data = base64Str.split(',')[1];
      } catch (e) {
        throw new Error("Could not fetch image for estimation.");
      }

      const promptText = `You are an AI Resource Estimator for municipal civic works. Analyze the civic issue shown in the image, categorized as "${issue.category}". Description: "${issue.description}". Provide a concise, bulleted breakdown of the estimated materials, labor hours, and total cost required to fix this issue. For the total cost, provide the amount in Indian Rupees (₹) and the equivalent in US Dollars ($) in brackets. Make it sound professional and realistic. Keep it under 100 words.`;

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${import.meta.env.VITE_GEMINI_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }, { inlineData: { mimeType: mimeType, data: base64Data } }] }],
          generationConfig: { responseMimeType: "text/plain" }
        })
      });

      if (!response.ok) throw new Error("Gemini API failed");
      const json = await response.json();
      setAiEstimate(json.candidates[0].content.parts[0].text);
    } catch (err: any) {
      toast.error(err.message || "Failed to generate estimate");
    } finally {
      setIsEstimating(false);
    }
  };

  const handleResolve = async () => {
    if (!user || role !== 'coordinator' || !resolveComment.trim() || loading) return;
    
    if (userLocation && issue.location) {
      const dist = getDistance(userLocation.lat, userLocation.lng, issue.location.latitude, issue.location.longitude);
      if (dist > 50.0) {
        toast.error("You must be within 50km of the issue to mark it as resolved.");
        return;
      }
    }
    
    setLoading(true);
    try {
      const issueRef = doc(db, 'issues', issue.id);
      const issueSnap = await getDoc(issueRef);
      
      if (issueSnap.exists() && (issueSnap.data().status === 'Resolved' || issueSnap.data().status === 'Closed')) {
        throw new Error("This issue is already resolved.");
      }

      if (!resolvePreview) {
        throw new Error("A proof photo is required to resolve this issue.");
      }

      setResolveStatus("AI Auditor is validating your fix...");
      const validation = await validateResolutionWithGemini(issue.imageUrl, resolvePreview, issue.description, resolveComment);
      
      if (!validation.isValid) {
        setResolveStatus(null);
        throw new Error(`AI Rejected Fix: ${validation.reasoning}`);
      }

      // Mandatory resolution comment
      await addDoc(collection(db, 'comments'), {
        issueId: issue.id, 
        userId: user.uid, 
        userName: user.displayName || 'Coordinator', 
        userPhoto: user.photoURL || null, 
        text: resolveComment, 
        isOfficialResolution: true, 
        resolvedImageUrl: resolvePreview || null,
        createdAt: new Date()
      });

      const userSnap = await getDoc(doc(db, 'users', user.uid));
      const userData = userSnap.data();

      // Fix "Re-Resolve" Voting Lockout: Delete all old votes if fixing a reopened issue
      if (issueSnap.data()?.status === 'Reopened') {
        const oldVotesQ = query(collection(db, 'resolution_votes'), where('issueId', '==', issue.id));
        const oldVotesSnap = await getDocs(oldVotesQ);
        const deletePromises: Promise<any>[] = [];
        oldVotesSnap.forEach(docSnap => deletePromises.push(deleteDoc(docSnap.ref)));
        await Promise.all(deletePromises);
      }

      await updateDoc(issueRef, {
        status: 'Resolved',
        resolvedBy: user.uid,
        resolvedByName: user.displayName || 'Unknown',
        resolvedByAgency: userData?.agencyName || 'Unknown Agency',
        resolvedImageUrl: resolvePreview || null,
        resolutionText: resolveComment,
        resolvedAt: new Date(),
        resolutionConfirmations: 0,
        resolutionRejections: 0,
        subscribedUserIds: arrayUnion(user.uid)
      });
      
      await notifySubscribers("Issue Resolved!", "A coordinator has fixed an issue you follow. Please check it!", "status");
      
      toast.success("Issue marked as Resolved. Awaiting community verification.");
      setShowResolveInput(false);
      setResolveComment('');
      setResolvePreview(null);
      setResolveStatus(null);
      onClose();
    } catch (err: any) {
      setError(err.message);
      toast.error(err.message || "Failed to resolve issue.");
      setResolveStatus(null);
    } finally {
      setLoading(false);
    }
  };

  const handleResolveFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setLoading(true);
      try {
        const compressedFile = await imageCompression(e.target.files[0], { maxSizeMB: 0.3, maxWidthOrHeight: 800, useWebWorker: false });
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.readAsDataURL(compressedFile);
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
        });
        setResolvePreview(base64);
      } catch (err: any) {
        toast.error("Failed to compress image.");
      } finally {
        setLoading(false);
      }
    }
  };

  const handleVoteResolution = async (vote: 'yes' | 'no') => {
    if (!user || loading) return;
    setLoading(true);
    try {
      const voteRef = doc(db, 'resolution_votes', `${issue.id}_${user.uid}`);
      const voteSnap = await getDoc(voteRef);
      if (voteSnap.exists()) {
        throw new Error("You have already voted on this resolution.");
      }

      const issueRef = doc(db, 'issues', issue.id);
      
      const issueSnap = await getDoc(issueRef);
      const currentData = issueSnap.data() as Issue;

      // Dynamic Threshold: 50% of verification count, min 1
      const threshold = Math.max(1, Math.ceil((currentData.verificationCount || 1) * 0.5));
      
      let newConfirmations = (currentData.resolutionConfirmations || 0) + (vote === 'yes' ? 1 : 0);
      let newRejections = (currentData.resolutionRejections || 0) + (vote === 'no' ? 1 : 0);
      
      let newStatus = currentData.status;
      let shouldAwardPoints = false;
      
      if (newConfirmations >= threshold || issue.reporterId === user.uid) {
         newStatus = 'Closed';
         shouldAwardPoints = true;
      } else if (newRejections >= threshold) {
         newStatus = 'Reopened';
      }

      await updateDoc(issueRef, {
        resolutionConfirmations: newConfirmations,
        resolutionRejections: newRejections,
        status: newStatus,
        subscribedUserIds: arrayUnion(user.uid)
      });
      
      if (newStatus === 'Reopened' && currentData.resolvedBy) {
        const coordRef = doc(db, 'users', currentData.resolvedBy);
        const coordSnap = await getDoc(coordRef);
        if (coordSnap.exists()) {
          const strikes = (coordSnap.data().strikes || 0) + 1;
          const newRole = strikes >= 3 ? 'citizen' : 'coordinator';
          await updateDoc(coordRef, {
            reputationPoints: increment(-50),
            strikes: strikes,
            role: newRole
          });
          if (newRole === 'citizen') {
             await addDoc(collection(db, 'notifications'), {
               userId: currentData.resolvedBy, issueId: issue.id,
               title: "Account Demoted", message: "You received 3 strikes for fake resolutions and lost coordinator privileges.",
               read: false, createdAt: new Date()
             });
          }
        }
      }
      
      await setDoc(voteRef, {
        issueId: issue.id,
        userId: user.uid,
        vote,
        createdAt: new Date()
      });

      if (shouldAwardPoints && currentData.resolvedBy) {
        await updateDoc(doc(db, 'users', currentData.resolvedBy), {
          reputationPoints: increment(50)
        });
      }

      if (newStatus === 'Closed') {
        await notifySubscribers("Issue Officially Closed", "The community confirmed this issue is fixed.", 'vote');
        toast.success("Community verified! Issue Officially Closed.");
      }
      else if (newStatus === 'Reopened') {
        await notifySubscribers("Issue Reopened", "The community rejected the fix for this issue.", 'vote');
        toast.error("Community rejected fix. Issue Reopened!");
      }
      else toast.success("Vote recorded! Awaiting more community votes.");
      
      onClose();
    } catch(err:any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReportResolution = async () => {
    if (!user || !reportTag || !reportText.trim() || loading) return;
    setLoading(true);
    try {
      const reportId = `${issue.id}_${user.uid}`;
      await setDoc(doc(db, 'reports', reportId), {
        issueId: issue.id,
        reporterId: user.uid,
        coordinatorId: issue.resolvedBy || '',
        tag: reportTag,
        text: reportText,
        createdAt: new Date()
      });
      toast.success("Report submitted for review.");
      setShowReportForm(false);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const officialResolution = comments.find(c => c.isOfficialResolution);
  const displayComments = comments.filter(c => !c.isOfficialResolution);

  return (
    <div className="fixed inset-0 z-[2000] bg-black/60 backdrop-blur-sm flex flex-col justify-end md:justify-center md:items-center p-0 md:p-4 animate-in fade-in duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]">
      <div className="bg-surface border border-border shadow-sm w-full md:max-w-2xl md:rounded-3xl rounded-t-3xl shadow-[0_20px_60px_rgb(0,0,0,0.4)] flex flex-col max-h-[90vh] overflow-hidden animate-in slide-in-from-bottom-8 md:slide-in-from-bottom-4 duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]">
        
        {/* Sticky Header */}
        <div className="flex justify-between items-center p-5 border-b border-border bg-surface-glass-light shrink-0 z-10">
          <h2 className="font-bold text-xl text-text-main truncate pr-2 tracking-tight">Issue Details</h2>
          <button onClick={onClose} className="text-text-sec hover:text-text-main bg-surface hover:bg-surface-hover rounded-full p-2 transition-colors shrink-0 active:scale-90 border border-border">
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-4 md:p-6 flex-1 flex flex-col">
          <img 
            src={issue.imageUrl} 
            alt="Issue" 
            className="w-full h-48 md:h-64 object-contain rounded-xl shadow-sm mb-4 shrink-0 bg-surface-glass" 
            onError={(e) => {
              e.currentTarget.src = 'https://placehold.co/800x400/f3f4f6/9ca3af?text=Image+Unavailable';
            }}
          />

          {issue.additionalImages && issue.additionalImages.length > 0 && (
            <div className="mb-4 shrink-0">
              <h4 className="text-xs font-bold text-text-sec mb-2 uppercase tracking-wider">Additional Evidence</h4>
              <div className="flex space-x-2 overflow-x-auto pb-2 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                {issue.additionalImages.map((img, idx) => (
                  <img 
                    key={idx}
                    src={img} 
                    alt={`Evidence ${idx + 1}`} 
                    className="w-24 h-24 object-cover rounded-lg border border-border shadow-sm shrink-0 bg-surface" 
                  />
                ))}
              </div>
            </div>
          )}
        
        <div className="flex flex-wrap gap-2 mb-4 shrink-0">
          <span className="bg-primary/20 text-primary text-xs font-semibold px-2.5 py-0.5 rounded border border-primary/30">
            {issue.category}
          </span>
          <span className={`text-xs font-semibold px-2.5 py-0.5 rounded border ${
            issue.status === 'Resolved' || issue.status === 'Closed' ? 'bg-status-green/20 text-status-green border-status-green/30' :
            issue.severity === 'High' ? 'bg-status-red/20 text-status-red border-status-red/30' :
            issue.severity === 'Medium' ? 'bg-status-amber/20 text-status-amber border-status-amber/30' :
            'bg-surface-hover text-text-sec border-border'
          }`}>
            {issue.severity} Severity
          </span>
          <span className={`text-xs font-semibold px-2.5 py-0.5 rounded border ${
            issue.status === 'Resolved' ? 'bg-status-green/20 text-status-green border-status-green/30' :
            issue.status === 'Closed' ? 'bg-surface-hover text-text-sec border-border' :
            issue.status === 'Verified' ? 'bg-status-amber/20 text-status-amber border-status-amber/30' :
            issue.status === 'Reopened' ? 'bg-purple-900/30 text-purple-400 border-purple-500/30' :
            'bg-status-red/20 text-status-red border-status-red/30'
          }`}>
            {issue.status}
          </span>
        </div>

        <p className="text-text-main text-sm mb-4 shrink-0">{issue.description}</p>
        <p className="text-text-sec text-xs mb-4 font-medium shrink-0">{issue.verificationCount} verifications</p>

        {issue.resolvedBy && (
           <div className="bg-card border border-border rounded-lg p-3 text-sm text-text-sec mb-4 shrink-0 flex justify-between items-center">
             <div>
               <span className="font-semibold">Resolved by:</span>{' '}
               <span 
                 className="font-bold text-primary cursor-pointer hover:underline" 
                 onClick={() => { onClose(); navigate(`/profile/${issue.resolvedBy}`); }}
               >
                 {issue.resolvedByName || 'Coordinator'} {issue.resolvedByAgency ? `(${issue.resolvedByAgency})` : ''}
               </span>
             </div>
             {(issue.resolutionConfirmations !== undefined) && (
               <div className="text-xs font-bold bg-surface px-2 py-1 rounded border border-border text-text-main">
                 Votes: {issue.resolutionConfirmations || 0} Yes / {issue.resolutionRejections || 0} No
               </div>
             )}
           </div>
        )}

         {(issue.status === 'Resolved' || issue.status === 'Closed') && (issue.resolutionText || officialResolution) && (
           <div className="bg-status-green/10 border border-status-green/30 rounded-lg p-4 mb-4 shrink-0 shadow-sm relative overflow-hidden">
             <div className="absolute top-0 right-0 p-2 opacity-10 text-status-green">
               <CheckCircle size={64} />
             </div>
             <div className="flex items-center space-x-2 text-status-green mb-2 font-bold text-sm relative z-10">
               <CheckCircle size={18} /> <span>Official Resolution</span>
             </div>
             <p className="text-sm text-status-green/90 mb-3 relative z-10">{issue.resolutionText || officialResolution?.text}</p>
             {(issue.resolvedImageUrl || officialResolution?.resolvedImageUrl) && (
               <img 
                 src={issue.resolvedImageUrl || officialResolution?.resolvedImageUrl} 
                 alt="Resolution" 
                 className="w-full max-h-64 object-contain rounded-lg border border-status-green/30 shadow-sm relative z-10 bg-surface-glass" 
                 onError={(e) => { e.currentTarget.style.display = 'none'; }}
               />
             )}
           </div>
         )}

        {error && (
          <div className="bg-status-red/10 text-status-red text-sm p-3 rounded-lg flex items-center mb-4 shrink-0 border border-status-red/30">
            <AlertTriangle size={16} className="mr-2 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col space-y-3 mb-6 shrink-0">
          {(issue.status === 'Reported' || issue.status === 'Reopened') && (
            <button 
              onClick={handleVerify}
              disabled={loading || issue.reporterId === user?.uid}
              className="w-full bg-primary/10 text-primary border border-primary/30 font-bold py-3.5 rounded-full shadow-sm hover:bg-primary/20 disabled:opacity-50 flex items-center justify-center space-x-2 active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]"
            >
              <ThumbsUp size={20} />
              <span>{issue.reporterId === user?.uid ? 'Cannot Verify Own Report' : 'Verify Issue'}</span>
            </button>
          )}

          {role === 'coordinator' && (issue.status === 'Verified' || issue.status === 'Reopened') && (
            <div className="bg-primary/10 p-4 rounded-xl border border-primary/30 space-y-3 mb-2">
              <div className="flex justify-between items-center mb-1">
                <h4 className="font-bold text-primary text-sm flex items-center">✨ AI Resource Estimator</h4>
                <button onClick={generateAIEstimate} disabled={isEstimating} className="text-xs bg-primary text-white px-3 py-1.5 rounded font-bold hover:opacity-90 transition-opacity disabled:opacity-50 shadow-sm">
                  {isEstimating ? 'Estimating...' : 'Generate Estimate'}
                </button>
              </div>
              {aiEstimate && (
                <div className="bg-surface border border-border rounded p-3 text-xs text-text-main whitespace-pre-wrap font-medium shadow-inner">
                  {aiEstimate}
                </div>
              )}
            </div>
          )}

          {role === 'coordinator' && (issue.status === 'Verified' || issue.status === 'Reopened') && !showResolveInput && (
            <button 
              onClick={() => setShowResolveInput(true)}
              disabled={loading}
              className="w-full bg-status-green text-white font-bold py-3.5 rounded-full shadow-[0_8px_20px_rgba(16,185,129,0.25)] hover:bg-emerald-600 disabled:opacity-50 flex items-center justify-center space-x-2 active:scale-[0.98] transition-all duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]"
            >
              <CheckCircle size={20} />
              <span>Fix & Resolve</span>
            </button>
          )}

          {showResolveInput && (
            <>
              <div className="bg-status-green/10 p-4 rounded-xl border border-status-green/30 space-y-3">
                <h4 className="font-bold text-status-green text-sm">Resolution Report</h4>
              <textarea 
                className="w-full p-2 text-sm border border-status-green/30 rounded focus:outline-none focus:ring-1 focus:ring-status-green bg-surface text-text-main" 
                placeholder="What work was done to fix this?"
                rows={3}
                value={resolveComment}
                onChange={e => setResolveComment(e.target.value)}
              />
              {resolvePreview && (
                <div className="relative inline-block mt-2">
                  <img src={resolvePreview} alt="Resolution" className="h-24 w-24 object-cover rounded shadow-sm border border-status-green/50" />
                  <button onClick={() => setResolvePreview(null)} className="absolute -top-2 -right-2 bg-status-red text-white rounded-full p-0.5 hover:opacity-80"><X size={14}/></button>
                </div>
              )}
              <div className="flex space-x-2">
                <label className="flex-1 py-2 text-sm text-status-green bg-status-green/20 border border-status-green/30 rounded font-medium flex items-center justify-center cursor-pointer hover:bg-status-green/30">
                  <Camera size={18} className="mr-2" /> {resolvePreview ? 'Change Photo' : 'Upload Proof'}
                  <input type="file" accept="image/*" className="hidden" onChange={handleResolveFileChange} disabled={loading} />
                </label>
                <button onClick={() => { setShowResolveInput(false); setResolvePreview(null); }} className="flex-1 py-2 text-sm text-text-main bg-surface border border-border rounded font-medium hover:bg-surface-hover">Cancel</button>
              </div>
              <button onClick={handleResolve} disabled={!resolveComment.trim() || !resolvePreview || loading} className="w-full py-2 mt-2 text-sm text-white bg-status-green rounded font-bold hover:opacity-90 disabled:opacity-50">
                {loading && resolveStatus ? resolveStatus : 'Submit Resolution'}
              </button>
            </div>
            </>
          )}

          {issue.status === 'Resolved' && role === 'citizen' && !hasVoted && (
             <div className="bg-primary/10 p-4 rounded-xl border border-primary/30 space-y-3">
               <h4 className="font-bold text-primary text-sm flex items-center"><AlertTriangle size={16} className="mr-2"/> Community Verification Needed</h4>
               <p className="text-xs text-text-sec">A coordinator marked this as resolved. Is it actually fixed?</p>
               <div className="flex space-x-2">
                  <button onClick={() => handleVoteResolution('yes')} className="flex-1 py-2 bg-surface text-status-green border border-status-green/50 rounded font-bold flex items-center justify-center shadow-sm hover:bg-status-green/10 transition-colors">
                    <ThumbsUp size={16} className="mr-2"/> Yes, it's fixed
                  </button>
                   <button onClick={() => handleVoteResolution('no')} className="flex-1 py-2 bg-surface text-status-red border border-status-red/50 rounded font-bold flex items-center justify-center shadow-sm hover:bg-status-red/10 transition-colors">
                     <ThumbsDown size={16} className="mr-2"/> No, still broken
                   </button>
                </div>
                {!showReportForm ? (
                  <button onClick={() => setShowReportForm(true)} className="w-full mt-2 py-1.5 text-xs font-semibold text-text-sec hover:text-status-red flex items-center justify-center transition-colors">
                     Report Fake Resolution
                  </button>
                ) : (
                  <div className="mt-4 pt-4 border-t border-border space-y-2">
                     <h5 className="font-bold text-status-red text-xs">File a Report</h5>
                     <select value={reportTag} onChange={e => setReportTag(e.target.value)} className="w-full p-2 text-sm border border-border rounded outline-none bg-surface text-text-main focus:border-status-red">
                       <option value="">Select Reason...</option>
                       <option value="Work Not Done">Work Not Done</option>
                       <option value="Incomplete">Incomplete Fix</option>
                       <option value="Spam">Spam/Fake</option>
                       <option value="Other">Other</option>
                     </select>
                     <textarea value={reportText} onChange={e => setReportText(e.target.value)} placeholder="Provide details..." rows={2} className="w-full p-2 text-sm border border-border bg-surface text-text-main rounded outline-none focus:border-status-red" />
                     <div className="flex space-x-2">
                        <button onClick={() => setShowReportForm(false)} className="flex-1 py-1.5 text-xs font-medium text-text-sec bg-surface border border-border rounded hover:bg-surface-hover">Cancel</button>
                        <button onClick={handleReportResolution} disabled={!reportTag || !reportText.trim()} className="flex-1 py-1.5 text-xs font-bold text-white bg-status-red rounded disabled:opacity-50">Submit Report</button>
                     </div>
                  </div>
                )}
              </div>
           )}

          {issue.status === 'Resolved' && role === 'citizen' && hasVoted && (
             <div className="bg-card p-4 rounded-xl border border-border text-center">
               <h4 className="font-bold text-text-main text-sm">Vote Recorded</h4>
               <p className="text-xs text-text-sec mt-1">Thank you for helping verify this resolution.</p>
             </div>
          )}
        </div>

        {/* Comments Section */}
        <div className="border-t border-border pt-4 flex-1 flex flex-col min-h-[250px]">
          <h3 className="font-bold text-text-main mb-4">Discussion ({displayComments.length})</h3>
          
          <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2">
            {displayComments.map(c => (
              <div key={c.id} className={`flex space-x-3 ${c.isOfficialResolution ? 'bg-status-green/10 p-3 rounded-xl border border-status-green/30' : ''}`}>
                <img 
                  src={c.userPhoto || `https://ui-avatars.com/api/?name=${c.userName}`} 
                  alt="Avatar" 
                  className="w-8 h-8 rounded-full cursor-pointer ring-2 ring-transparent hover:ring-primary transition-all bg-surface" 
                  onClick={() => { onClose(); navigate(`/profile/${c.userId}`); }}
                  onError={(e) => { e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(c.userName)}`; }}
                />
                <div>
                  <div className="flex items-center space-x-2">
                    <span 
                      className="font-semibold text-sm text-text-main cursor-pointer hover:text-primary hover:underline"
                      onClick={() => { onClose(); navigate(`/profile/${c.userId}`); }}
                    >
                      {c.userName}
                    </span>
                    {c.isOfficialResolution && <span className="bg-status-green text-white text-[10px] px-1.5 py-0.5 rounded font-bold">OFFICIAL RESOLUTION</span>}
                  </div>
                  <p className={`text-sm mt-1 ${c.isOfficialResolution ? 'text-status-green font-medium' : 'text-text-sec'}`}>{c.text}</p>
                  {c.resolvedImageUrl && (
                    <img 
                      src={c.resolvedImageUrl} 
                      alt="Resolution" 
                      className="mt-2 h-32 w-auto object-contain rounded-lg border border-border shadow-sm" 
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  )}
                </div>
              </div>
            ))}
            {displayComments.length === 0 && <p className="text-text-sec text-sm text-center py-4">No comments yet. Be the first!</p>}
          </div>

          <div className="flex space-x-3 mt-auto pt-4 shrink-0 bg-surface-glass backdrop-blur-md p-4 md:p-6 border-t border-border">
            <input 
              type="text" 
              placeholder="Add a comment..."
              className="flex-1 px-4 py-3 text-sm bg-surface border border-border rounded-full focus:bg-card focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all shadow-inner placeholder-text-muted text-text-main"
              value={newComment}
              onChange={e => setNewComment(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handlePostComment()}
            />
            <button 
              onClick={handlePostComment}
              disabled={!newComment.trim() || loading}
              className="w-12 h-12 bg-primary text-white rounded-full flex items-center justify-center shrink-0 disabled:opacity-50 hover:bg-indigo-600 shadow-md shadow-indigo-500/20 active:scale-90 transition-all duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]"
            >
              <Send size={18} className="ml-1" />
            </button>
          </div>
        </div>

        </div>
      </div>
    </div>
  );
};
