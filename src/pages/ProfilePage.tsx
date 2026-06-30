import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { User, LogOut, Award, Database, Shield, FileText, CheckCircle,  } from 'lucide-react';
import { collection, doc, updateDoc, getDoc, query, where, getDocs } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useGeolocation } from '../hooks/useGeolocation';
import { seedDatabase } from '../utils/seedData';
import toast from 'react-hot-toast';
import { useParams, useNavigate } from 'react-router-dom';
import type { UserProfile, Issue } from '../types';
import { ScrollToTop } from '../components/ScrollToTop';
import { getBadgeForPoints } from '../utils/badges';
import { motion } from 'motion/react';

export const ProfilePage = () => {
  const { userId } = useParams();
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const { coords } = useGeolocation();
  const scrollRef = React.useRef<HTMLDivElement>(null);
  
  const [targetUser, setTargetUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  
  const [showAgencyForm, setShowAgencyForm] = useState(false);
  const [agencyName, setAgencyName] = useState('');
  const [agencyDept, setAgencyDept] = useState('');

  const [activeTab, setActiveTab] = useState<'reported' | 'verified' | 'resolved'>('reported');
  const [contributions, setContributions] = useState<Issue[]>([]);
  const [loadingContributions, setLoadingContributions] = useState(false);
  const [isContributionsOpen, setIsContributionsOpen] = useState(false);

  // If no userId in URL, view own profile
  const isOwnProfile = !userId || (user && userId === user.uid);
  const profileId = userId || (user ? user.uid : null);

  useEffect(() => {
    if (!profileId) return;

    const fetchProfile = async () => {
      setLoading(true);
      try {
        const docRef = doc(db, 'users', profileId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setTargetUser({ uid: docSnap.id, ...docSnap.data() } as UserProfile);
        } else {
          toast.error("User not found");
          navigate('/');
        }
      } catch (err) {
        console.error("Failed to fetch user", err);
        toast.error("Failed to load profile");
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, [profileId, navigate]);

  useEffect(() => {
    if (!profileId) return;
    const fetchContributions = async () => {
      setLoadingContributions(true);
      setContributions([]);
      try {
        let q;
        if (activeTab === 'reported') {
          q = query(collection(db, 'issues'), where('reporterId', '==', profileId));
        } else if (activeTab === 'resolved') {
          q = query(collection(db, 'issues'), where('resolvedBy', '==', profileId));
        } else if (activeTab === 'verified') {
           const vq = query(collection(db, 'verifications'), where('userId', '==', profileId));
           const vsnap = await getDocs(vq);
           const issueIds = vsnap.docs.map(d => d.data().issueId);
           
           if (issueIds.length > 0) {
             const issues: Issue[] = [];
             for (const id of issueIds.slice(0, 10)) { // limit to 10 for performance in MVP
               const iSnap = await getDoc(doc(db, 'issues', id));
               if (iSnap.exists()) issues.push({ id: iSnap.id, ...iSnap.data() } as Issue);
             }
             issues.sort((a, b) => b.createdAt.seconds - a.createdAt.seconds);
             setContributions(issues);
           }
           setLoadingContributions(false);
           return;
        }

        if (q) {
          const snap = await getDocs(q);
          const issues = snap.docs.map(d => ({ id: d.id, ...d.data() } as Issue));
          issues.sort((a, b) => b.createdAt.seconds - a.createdAt.seconds);
          setContributions(issues);
        }
      } catch (err) {
        console.error("Failed to fetch contributions", err);
      } finally {
        setLoadingContributions(false);
      }
    };
    fetchContributions();
  }, [profileId, activeTab]);

  const handleRegisterAgency = async () => {
    if (!user || !agencyName || !agencyDept) return;
    const toastId = toast.loading("Registering agency credentials...");
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        role: 'coordinator',
        agencyName,
        agencyDept
      });
      toast.success("Successfully registered as Coordinator!", { id: toastId });
      setShowAgencyForm(false);
      // Update local state to reflect change
      if (targetUser) setTargetUser({ ...targetUser, role: 'coordinator', agencyName } as UserProfile);
    } catch (error: any) {
      toast.error(error.message, { id: toastId });
    }
  };

  const handleSeedData = async () => {
    if (!coords || !user) {
      toast.error("Waiting for location to seed nearby data...");
      return;
    }
    await seedDatabase(coords, user.uid);
  };

  if (!profileId || loading) {
    return <div className="flex justify-center items-center h-full text-text-sec">Loading profile...</div>;
  }

  if (!targetUser) return null;

  return (
    <div ref={scrollRef} className="flex flex-col h-full bg-surface p-4 overflow-y-auto">
      <ScrollToTop containerRef={scrollRef} />
      <motion.div 
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center space-x-2 mb-6 text-text-main mt-4"
      >
        <div className="bg-primary/20 p-2 rounded-xl shadow-[0_0_15px_var(--color-primary)]">
          <User size={28} className="text-primary" />
        </div>
        <h1 className="text-2xl font-bold">{isOwnProfile ? 'My Profile' : 'Public Profile'}</h1>
      </motion.div>

      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-surface border border-border shadow-sm p-4 rounded-xl flex items-center space-x-4 mb-6"
      >
        <img
          src={targetUser.photoURL || `https://ui-avatars.com/api/?name=${targetUser.displayName}`}
          alt="avatar"
          className="w-16 h-16 rounded-full ring-2 ring-primary object-cover shrink-0"
        />
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-bold text-text-main truncate">{targetUser.displayName}</h2>
          {isOwnProfile && <p className="text-text-sec text-xs truncate">{targetUser.email}</p>}
          <div className="flex flex-wrap gap-2 mt-1.5">
            <span className="bg-blue-50 text-blue-800 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border border-blue-100">
              {targetUser.role}
            </span>
            {getBadgeForPoints(targetUser.reputationPoints) && (
              <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider border flex items-center ${getBadgeForPoints(targetUser.reputationPoints)!.color}`}>
                <span className="mr-1 text-xs">{getBadgeForPoints(targetUser.reputationPoints)!.icon}</span> {getBadgeForPoints(targetUser.reputationPoints)!.title}
              </span>
            )}
            {targetUser.agencyName && (
               <span className="text-[10px] text-primary font-bold flex items-center bg-primary/10 px-2 py-0.5 rounded border border-primary/20 uppercase tracking-wider backdrop-blur-sm">
                 <Shield size={12} className="mr-1" /> {targetUser.agencyName}
               </span>
            )}
          </div>
        </div>
        <div className="flex flex-col items-center justify-center bg-card px-3 py-2 rounded-lg border border-border shrink-0">
          <Award size={16} className="text-primary mb-0.5 drop-shadow-[0_0_8px_rgba(var(--color-primary),0.8)]" />
          <span className="text-lg font-black text-primary leading-none drop-shadow-[0_0_8px_rgba(var(--color-primary),0.8)]">{targetUser.reputationPoints || 0}</span>
          <span className="text-[9px] font-bold text-text-sec uppercase mt-0.5 tracking-wider">Pts</span>
        </div>
      </motion.div>

      {/* Contributions Section */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="mb-6"
      >
        <button 
          onClick={() => setIsContributionsOpen(!isContributionsOpen)}
          className="w-full flex items-center justify-between font-bold text-lg text-text-main mb-2 bg-surface border border-border shadow-sm p-4 rounded-xl hover:border-primary/50 transition-colors group"
        >
          <span className="group-hover:text-primary transition-colors">Contributions & Activity</span>
          <span className="text-text-sec group-hover:text-primary transition-colors">{isContributionsOpen ? '▲' : '▼'}</span>
        </button>
        
        {isContributionsOpen && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-4 mb-2"
          >
            <div className="flex space-x-2 mb-4 bg-surface-glass-light p-1.5 rounded-xl border border-border">
              <button 
                onClick={() => setActiveTab('reported')}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center ${activeTab === 'reported' ? 'bg-primary text-white shadow-[0_2px_10px_var(--color-primary)]' : 'text-text-sec hover:text-text-main'}`}
              >
                <FileText size={14} className="mr-1" /> Reported
              </button>
          <button 
            onClick={() => setActiveTab('verified')}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center ${activeTab === 'verified' ? 'bg-primary text-white shadow-[0_2px_10px_var(--color-primary)]' : 'text-text-sec hover:text-text-main'}`}
          >
            <CheckCircle size={14} className="mr-1" /> Verified
          </button>
          {targetUser.role === 'coordinator' && (
            <button 
              onClick={() => setActiveTab('resolved')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center ${activeTab === 'resolved' ? 'bg-primary text-white shadow-[0_2px_10px_var(--color-primary)]' : 'text-text-sec hover:text-text-main'}`}
            >
              <Shield size={14} className="mr-1" /> Resolved
            </button>
          )}
        </div>

        <div className="space-y-3">
          {loadingContributions ? (
            <p className="text-sm text-center text-text-sec py-4">Loading contributions...</p>
          ) : contributions.length === 0 ? (
            <p className="text-sm text-center text-text-sec py-4">No {activeTab} issues found.</p>
          ) : (
            contributions.map(issue => (
              <div key={issue.id} className="bg-surface border border-border shadow-sm p-3 rounded-xl flex items-center space-x-3 hover:border-primary/50 transition-colors">
                <img src={issue.imageUrl} className="w-12 h-12 rounded object-cover shrink-0 border border-border" alt="issue" />
                <div className="flex-1 min-w-0">
                   <div className="flex justify-between items-start">
                     <p className="font-semibold text-sm text-text-main truncate">{issue.category}</p>
                     <span className="text-[10px] font-bold text-status-green bg-status-green/10 border border-status-green/20 px-1.5 py-0.5 rounded ml-2 shrink-0">
                       +{activeTab === 'reported' ? 10 : activeTab === 'verified' ? 5 : 50} pts
                     </span>
                   </div>
                   <p className="text-xs text-text-sec truncate">{issue.description}</p>
                </div>
              </div>
            ))
          )}
        </div>
        </motion.div>
        )}
      </motion.div>

      {isOwnProfile && (
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="mt-auto space-y-4 pt-4 border-t border-border"
        >
          <button
            onClick={logout}
            className="w-full bg-surface border border-border shadow-sm border border-status-red/30 text-status-red font-semibold py-3 rounded-lg shadow-sm hover:bg-status-red/10 flex items-center justify-center space-x-2 transition-colors"
          >
            <LogOut size={20} />
            <span>Log Out</span>
          </button>

          {role === 'citizen' && !showAgencyForm && (
            <button 
              onClick={() => setShowAgencyForm(true)}
              className="w-full bg-primary/10 border border-primary/30 text-primary font-semibold py-3 rounded-lg shadow-sm hover:bg-primary/20 flex items-center justify-center space-x-2 transition-colors"
            >
              <Shield size={20} />
              <span>Register as Agency Coordinator</span>
            </button>
          )}

          {showAgencyForm && (
            <div className="bg-primary/10 p-4 rounded-xl border border-primary/30 backdrop-blur-md">
              <h3 className="font-bold text-primary mb-3 text-sm">Agency Registration</h3>
              <input 
                type="text" 
                placeholder="Agency Name (e.g. City Public Works)"
                className="w-full p-2 mb-2 text-sm rounded border border-primary/20 outline-none bg-surface-glass-light text-text-main placeholder-text-muted focus:border-primary transition-colors"
                value={agencyName}
                onChange={e => setAgencyName(e.target.value)}
              />
              <input 
                type="text" 
                placeholder="Department (e.g. Sanitation)"
                className="w-full p-2 mb-3 text-sm rounded border border-primary/20 outline-none bg-surface-glass-light text-text-main placeholder-text-muted focus:border-primary transition-colors"
                value={agencyDept}
                onChange={e => setAgencyDept(e.target.value)}
              />
              <div className="flex space-x-2">
                <button onClick={() => setShowAgencyForm(false)} className="flex-1 py-2 text-sm font-medium text-text-sec bg-surface rounded border border-border hover:bg-surface-hover transition-colors">Cancel</button>
                <button 
                  onClick={handleRegisterAgency} 
                  disabled={!agencyName || !agencyDept}
                  className="flex-1 py-2 text-sm font-bold text-white bg-primary rounded disabled:opacity-50 hover:bg-primary-hover shadow-[0_2px_10px_var(--color-primary)] transition-all"
                >
                  Submit
                </button>
              </div>
            </div>
          )}

          {/* ponytail: Quick dev tool to populate DB for judges */}
          <button
            onClick={handleSeedData}
            disabled={!coords}
            title={!coords ? "Waiting for location..." : ""}
            className="w-full bg-surface border border-border shadow-sm border border-border text-text-sec font-semibold py-3 rounded-lg hover:border-primary/50 hover:text-text-main flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Database size={20} />
            <span>Seed Dummy Data {!coords && "(Locating...)"}</span>
          </button>
        </motion.div>
      )}
    </div>
  );
};
