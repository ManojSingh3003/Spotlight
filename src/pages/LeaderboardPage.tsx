import React, { useEffect, useState } from 'react';
import { collection, query, orderBy, limit, onSnapshot, where, getCountFromServer } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Trophy, Medal, Globe, MapPin } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { ScrollToTop } from '../components/ScrollToTop';
import { getBadgeForPoints } from '../utils/badges';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../contexts/AuthContext';
import { useGeolocation } from '../hooks/useGeolocation';

interface UserData {
  id: string;
  displayName: string;
  photoURL: string;
  reputationPoints: number;
  role: string;
}

export const LeaderboardPage = () => {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const { user, points, role } = useAuth();
  const { coords } = useGeolocation();
  
  const [leaders, setLeaders] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterRole, setFilterRole] = useState<'all' | 'citizen' | 'coordinator'>('all');
  const [scope, setScope] = useState<'global' | 'local'>('global');
  const [globalRank, setGlobalRank] = useState<number | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    setLoading(true);
    let q;
    
    if (scope === 'global') {
      q = query(collection(db, 'users'), orderBy('reputationPoints', 'desc'), limit(100));
    } else {
      if (!coords) {
        setLoading(false);
        return;
      }
      const myGridCell = `${Math.round(coords.lat)},${Math.round(coords.lng)}`;
      q = query(collection(db, 'users'), where('gridCell', '==', myGridCell));
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      let fetched = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as UserData[];
      if (scope === 'local') {
        fetched = fetched.sort((a, b) => b.reputationPoints - a.reputationPoints);
      }
      setLeaders(fetched);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [scope, coords]);

  useEffect(() => {
    if (scope !== 'global' || !user || points === undefined) return;
    const fetchGlobalRank = async () => {
      try {
        const rankQuery = query(collection(db, 'users'), where('reputationPoints', '>', points));
        const snap = await getCountFromServer(rankQuery);
        setGlobalRank(snap.data().count + 1);
      } catch (e) {
        console.error(e);
      }
    };
    fetchGlobalRank();
  }, [scope, user, points]);

  const filteredLeaders = leaders.filter(u => filterRole === 'all' || u.role === filterRole);
  const top10 = filteredLeaders.slice(0, 10);

  let myDisplayRank: number | null = null;
  let amIInTop10 = false;
  let myData: UserData | null = null;
  
  if (user) {
    if (scope === 'local') {
      const myIndexInFiltered = filteredLeaders.findIndex(u => u.id === user.uid);
      if (myIndexInFiltered >= 0) {
        myDisplayRank = myIndexInFiltered + 1;
        myData = filteredLeaders[myIndexInFiltered];
        if (myDisplayRank <= 10) amIInTop10 = true;
      }
    } else {
      const myIndexInTop10 = top10.findIndex(u => u.id === user.uid);
      if (myIndexInTop10 >= 0) {
        myDisplayRank = myIndexInTop10 + 1;
        amIInTop10 = true;
      } else {
        myDisplayRank = filterRole === 'all' ? globalRank : null; 
        myData = {
          id: user.uid,
          displayName: user.displayName || 'Me',
          photoURL: user.photoURL || '',
          reputationPoints: points,
          role: role || 'citizen'
        };
      }
    }
  }

  const containerVariants: any = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.08 }
    }
  };

  const itemVariants: any = {
    hidden: { opacity: 0, x: -20 },
    show: { opacity: 1, x: 0, transition: { type: "spring", stiffness: 100, damping: 20 } }
  };

  const renderRankBadge = (index: number) => {
    if (index === 0) return { bg: 'bg-yellow-400/20 text-yellow-400 border border-yellow-400/50 shadow-[0_0_15px_rgba(250,204,21,0.2)]', title: scope === 'local' ? 'Local Hero (Gold)' : 'Global Champion' };
    if (index === 1) return { bg: 'bg-gray-400/20 text-gray-300 border border-gray-400/50 shadow-[0_0_15px_rgba(156,163,175,0.2)]', title: scope === 'local' ? 'Local Hero (Silver)' : 'Global Contender' };
    if (index === 2) return { bg: 'bg-amber-700/20 text-amber-500 border border-amber-700/50 shadow-[0_0_15px_rgba(180,83,9,0.2)]', title: scope === 'local' ? 'Local Hero (Bronze)' : 'Global Challenger' };
    return { bg: 'bg-surface-hover text-text-sec border border-border', title: '' };
  };

  const UserRow = ({ u, index, isCurrentUser = false }: { u: UserData, index: number, isCurrentUser?: boolean }) => {
    const badgeInfo = renderRankBadge(index);
    return (
      <motion.div 
        variants={!isCurrentUser ? itemVariants : undefined}
        onClick={() => navigate(`/profile/${u.id}`)} 
        className={`${isCurrentUser ? 'bg-surface border-primary shadow-lg ring-1 ring-primary/20 sticky bottom-4 z-50 mt-4' : 'bg-surface border-border hover:border-primary/50'} border shadow-sm flex items-center p-4 rounded-xl cursor-pointer transition-colors group relative overflow-hidden`}
      >
        {index < 3 && (
          <div className={`absolute left-0 top-0 bottom-0 w-1 ${
            index === 0 ? 'bg-yellow-400 drop-shadow-[0_0_8px_rgba(250,204,21,0.8)]' :
            index === 1 ? 'bg-gray-300 drop-shadow-[0_0_8px_rgba(209,213,219,0.8)]' :
            'bg-amber-600 drop-shadow-[0_0_8px_rgba(217,119,6,0.8)]'
          }`} />
        )}
        
        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm mr-4 z-10 ${badgeInfo.bg}`}>
          #{index + 1}
        </div>
        <img 
          src={u.photoURL || `https://ui-avatars.com/api/?name=${u.displayName}`} 
          alt="avatar" 
          className="w-12 h-12 rounded-full border-2 border-border object-cover mr-4 z-10 group-hover:border-primary transition-colors"
        />
        <div className="flex-1 min-w-0 z-10">
          <p className="font-semibold text-text-main flex items-center flex-wrap gap-2 text-lg">
            <span className="truncate group-hover:text-primary transition-colors">{isCurrentUser ? 'You' : u.displayName}</span>
            {badgeInfo.title && (
              <span className={`text-[10px] px-2 py-0.5 rounded font-bold border ${index === 0 ? 'text-yellow-400 border-yellow-400/50' : index === 1 ? 'text-gray-300 border-gray-400/50' : 'text-amber-500 border-amber-700/50'} bg-opacity-10 shrink-0 backdrop-blur-md`}>
                {badgeInfo.title}
              </span>
            )}
            {getBadgeForPoints(u.reputationPoints) && !badgeInfo.title && (
              <span className={`text-[10px] px-2 py-0.5 rounded font-bold border ${getBadgeForPoints(u.reputationPoints)!.color} bg-opacity-10 shrink-0 backdrop-blur-md`} title={getBadgeForPoints(u.reputationPoints)!.title}>
                {getBadgeForPoints(u.reputationPoints)!.icon} {getBadgeForPoints(u.reputationPoints)!.title}
              </span>
            )}
          </p>
          <p className="text-xs text-text-sec capitalize mt-1 font-medium">{u.role}</p>
        </div>
        <div className="font-black text-xl text-text-main z-10 group-hover:text-primary group-hover:drop-shadow-[0_0_10px_rgba(var(--color-primary),0.5)] transition-all">
          {u.reputationPoints} <span className="text-xs font-bold text-text-sec group-hover:text-primary/70">PTS</span>
        </div>
      </motion.div>
    );
  };

  return (
    <div ref={scrollRef} className="flex flex-col h-full bg-surface overflow-y-auto">
      <div className="max-w-5xl mx-auto w-full px-4 md:px-12 lg:px-24 py-4 pb-24">
        <ScrollToTop containerRef={scrollRef} />
        
        <div className="flex justify-between items-center mb-6 mt-4">
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center space-x-2 text-text-main"
        >
          <div className="bg-primary/20 p-2 rounded-xl shadow-[0_0_15px_var(--color-primary)]">
            <Trophy size={28} className="text-primary" />
          </div>
          <h1 className="text-2xl font-bold">Leaderboard</h1>
        </motion.div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4 border-b border-border pb-4">
        <div className="flex bg-surface-hover rounded-lg p-1 w-full md:w-auto">
          <button
            onClick={() => setScope('global')}
            className={`flex-1 md:flex-none flex items-center justify-center space-x-2 px-6 py-2 rounded-md text-sm font-bold transition-all ${scope === 'global' ? 'bg-primary text-white shadow-sm' : 'text-text-sec hover:text-text-main'}`}
          >
            <Globe size={16} /> <span>Global</span>
          </button>
          <button
            onClick={() => setScope('local')}
            className={`flex-1 md:flex-none flex items-center justify-center space-x-2 px-6 py-2 rounded-md text-sm font-bold transition-all ${scope === 'local' ? 'bg-primary text-white shadow-sm' : 'text-text-sec hover:text-text-main'}`}
          >
            <MapPin size={16} /> <span>Local Vicinity</span>
          </button>
        </div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex space-x-2 shrink-0 bg-surface-glass-light p-1.5 rounded-full border border-border w-fit"
        >
          <button 
            onClick={() => setFilterRole('all')}
            className={`px-4 py-1 rounded-full text-xs font-semibold transition-colors ${filterRole === 'all' ? 'bg-text-main text-surface shadow-sm' : 'text-text-sec hover:text-text-main'}`}
          >
            All Roles
          </button>
          <button 
            onClick={() => setFilterRole('citizen')}
            className={`px-4 py-1 rounded-full text-xs font-semibold transition-colors ${filterRole === 'citizen' ? 'bg-text-main text-surface shadow-sm' : 'text-text-sec hover:text-text-main'}`}
          >
            Citizens
          </button>
          <button 
            onClick={() => setFilterRole('coordinator')}
            className={`px-4 py-1 rounded-full text-xs font-semibold transition-colors ${filterRole === 'coordinator' ? 'bg-text-main text-surface shadow-sm' : 'text-text-sec hover:text-text-main'}`}
          >
            Coordinators
          </button>
        </motion.div>
      </div>

      {loading ? (
        <div className="flex justify-center py-10 text-text-sec font-medium animate-pulse">Loading {scope} heroes...</div>
      ) : scope === 'local' && !coords ? (
         <div className="flex flex-col items-center justify-center py-20 text-center text-text-sec">
          <MapPin size={48} className="mb-4 text-text-muted animate-bounce" />
          <p className="font-medium text-lg">Locating your area...</p>
          <p className="text-sm mt-2 opacity-80">We need your location to show the local hero board.</p>
        </div>
      ) : top10.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center text-text-sec">
          <Medal size={48} className="mb-4 text-text-muted" />
          <p className="font-medium text-lg">No heroes found.</p>
          <p className="text-sm mt-2 opacity-80">Be the first to top this board!</p>
        </div>
      ) : (
        <div className="relative pb-24">
          <motion.div 
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="flex flex-col space-y-3"
          >
            {top10.map((u, index) => (
              <UserRow key={u.id} u={u} index={index} />
            ))}
          </motion.div>

          {/* Current User Fixed Banner */}
          <AnimatePresence>
            {!amIInTop10 && myDisplayRank && myData && (
              <motion.div
                initial={{ opacity: 0, y: 50 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 50 }}
                className="sticky bottom-4 mt-8 z-50"
              >
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-surface text-text-sec text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border border-border shadow-sm z-50">
                  Your Rank
                </div>
                <UserRow u={myData} index={myDisplayRank - 1} isCurrentUser={true} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
      </div>
    </div>
  );
};
