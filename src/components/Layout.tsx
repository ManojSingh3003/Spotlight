import React, { useEffect, useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { Map, Trophy, User, Bell, ChevronLeft, LayoutDashboard, BarChart3, MessageSquare, CheckCircle, Vote, Info, Sun, Moon } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { useGeolocation } from '../hooks/useGeolocation';
import { doc, updateDoc, deleteDoc, GeoPoint, collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { AppNotification } from '../types';
import { ChatAgent } from './ChatAgent';

export const Layout = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { coords } = useGeolocation();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    if (user && coords) {
      const latGrid = Math.round(coords.lat);
      const lngGrid = Math.round(coords.lng);
      const gridCell = `${latGrid},${lngGrid}`;
      
      updateDoc(doc(db, 'users', user.uid), {
        lastKnownLocation: new GeoPoint(coords.lat, coords.lng),
        gridCell,
        lastActiveAt: new Date()
      }).catch(console.error);
    }
  }, [user, coords]);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'notifications'), where('userId', '==', user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const notifs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as AppNotification));
      const getSecs = (c: any) => c?.seconds || (c instanceof Date ? Math.floor(c.getTime() / 1000) : Math.floor(Date.now() / 1000));
      notifs.sort((a, b) => getSecs(b.createdAt) - getSecs(a.createdAt));
      setNotifications(notifs);
    });
    return () => unsubscribe();
  }, [user]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const markAsRead = async (nId: string) => {
    await updateDoc(doc(db, 'notifications', nId), { read: true }).catch(console.error);
  };

  const clearAll = async () => {
    try {
      await Promise.all(notifications.map(n => deleteDoc(doc(db, 'notifications', n.id))));
    } catch (err) {
      console.error(err);
    }
  };

  const handleNotificationClick = async (n: AppNotification) => {
    if (!n.read) {
      await markAsRead(n.id);
    }
    setShowNotifications(false);
    navigate(`/?issue=${n.issueId}`);
  };

  const formatTimeAgo = (seconds?: number) => {
    if (!seconds) return 'Just now';
    const diff = Math.floor(Date.now() / 1000 - seconds);
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  };

  const getNotificationIcon = (type?: string) => {
    switch (type) {
      case 'comment': return <MessageSquare size={16} className="text-blue-500" />;
      case 'status': return <CheckCircle size={16} className="text-status-green" />;
      case 'vote': return <Vote size={16} className="text-status-amber" />;
      default: return <Info size={16} className="text-primary" />;
    }
  };

  return (
    <div className="flex flex-col md:flex-row-reverse h-[100dvh] w-full overflow-hidden bg-surface text-text-main">
      <main className="flex-1 relative overflow-hidden bg-surface">
        
        {user && (
          <div className="absolute top-4 right-4 z-[2000] flex space-x-2">
            <button
              onClick={toggleTheme}
              className="relative p-3 bg-surface rounded-full shadow-sm border border-border text-text-sec hover:text-text-main hover:border-primary/50 active:scale-95 hover:-translate-y-[1px] transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="Toggle Theme"
            >
              {theme === 'dark' ? <Sun size={22} /> : <Moon size={22} />}
            </button>
            <button 
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative p-3 bg-surface rounded-full shadow-sm border border-border text-text-sec hover:text-text-main hover:border-primary/50 active:scale-95 hover:-translate-y-[1px] transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Bell size={22} />
              {unreadCount > 0 && (
                <span className="absolute top-0 right-0 bg-primary text-white text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full shadow-sm">
                  {unreadCount}
                </span>
              )}
            </button>
            
            {showNotifications && (
              <div className="absolute top-[68px] right-0 w-80 md:w-96 bg-surface rounded-2xl shadow-xl border border-border overflow-hidden flex flex-col max-h-[70vh] animate-in slide-in-from-top-2 fade-in duration-200">
                <div className="p-4 border-b border-border bg-surface flex justify-between items-center shrink-0">
                  <h3 className="font-bold text-text-main">Notifications</h3>
                  <div className="flex space-x-3">
                    {unreadCount > 0 && (
                      <button 
                        className="text-xs text-primary font-medium hover:text-primary-hover focus:outline-none"
                        onClick={() => notifications.forEach(n => !n.read && markAsRead(n.id))}
                      >
                        Mark read
                      </button>
                    )}
                    {notifications.length > 0 && (
                      <button 
                        className="text-xs text-status-red font-medium hover:opacity-80 focus:outline-none"
                        onClick={clearAll}
                      >
                        Clear all
                      </button>
                    )}
                  </div>
                </div>
                <div className="overflow-y-auto flex-1 p-2 space-y-1">
                  {notifications.length === 0 && (
                    <p className="text-center text-text-sec text-sm py-8">No notifications yet.</p>
                  )}
                  {notifications.map(n => (
                    <div 
                      key={n.id} 
                      onClick={() => handleNotificationClick(n)}
                      className={`p-3 rounded-xl cursor-pointer transition-colors flex space-x-3 items-start ${n.read ? 'bg-surface opacity-60 hover:bg-surface-hover' : 'bg-primary/5 border border-primary/20 hover:bg-primary/10'}`}
                    >
                      {n.imageUrl ? (
                        <div className="relative shrink-0">
                           <img src={n.imageUrl} alt="Thumbnail" className="w-12 h-12 rounded-lg object-cover border border-border shadow-sm" />
                           <div className="absolute -bottom-1 -right-1 bg-surface rounded-full p-0.5 shadow-sm border border-border">
                             {getNotificationIcon(n.type)}
                           </div>
                        </div>
                      ) : (
                         <div className="w-10 h-10 rounded-full bg-surface-hover flex items-center justify-center shrink-0 border border-border">
                           {getNotificationIcon(n.type)}
                         </div>
                      )}
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start mb-0.5">
                          <h4 className={`text-sm truncate pr-2 ${n.read ? 'font-medium text-text-main' : 'font-bold text-text-main'}`}>{n.title}</h4>
                          <span className="text-[10px] font-medium text-text-sec whitespace-nowrap">{formatTimeAgo((n.createdAt as any)?.seconds || Math.floor((n.createdAt as any)?.getTime?.() / 1000) || undefined)}</span>
                        </div>
                        <p className="text-xs text-text-sec leading-snug line-clamp-2">{n.message}</p>
                        {n.issueCategory && (
                          <span className="inline-block mt-1.5 px-1.5 py-0.5 bg-surface-hover text-text-sec text-[9px] font-bold rounded uppercase tracking-wider border border-border">
                            {n.issueCategory}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <Outlet />
        {user && <ChatAgent />}
      </main>
      
      <nav className={`bg-surface border-t border-border md:border-none md:border-r shadow-sm md:shadow-none flex md:flex-col items-center h-16 md:h-full ${isCollapsed ? 'md:w-20' : 'md:w-64'} transition-[width] duration-300 shrink-0 z-50 md:py-6 relative`}>
        
        <button 
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="hidden md:flex absolute -right-3 top-8 bg-surface border border-border rounded-full p-1.5 shadow-sm text-text-sec hover:text-text-main z-50 transition-transform duration-300 hover:scale-110 focus-visible:ring-2 focus-visible:ring-primary"
          style={{ transform: isCollapsed ? 'rotate(180deg)' : 'rotate(0deg)' }}
        >
          <ChevronLeft size={14} strokeWidth={3} />
        </button>

        <div className="hidden md:flex items-center w-full px-6 mb-8 overflow-hidden">
          <img src="/logo.png" alt="Spotlight Logo" className="w-9 h-9 shrink-0 object-contain drop-shadow-[0_0_8px_rgba(37,99,235,0.6)] bg-black/10 rounded-xl" />
          <span className={`ml-3 font-extrabold text-xl tracking-tight text-text-main overflow-hidden whitespace-nowrap transition-all duration-300 origin-left ${isCollapsed ? 'opacity-0 scale-95 w-0' : 'opacity-100 scale-100 w-auto'}`}>
            Spotlight
          </span>
        </div>

        <div className="flex md:flex-col w-full px-2 md:px-3 space-y-0 md:space-y-2 h-full justify-around md:justify-start">
          {[
            { to: "/", icon: Map, label: "Map" },
            { to: "/leaderboard", icon: Trophy, label: "Leaderboard" },
            { to: "/insights", icon: BarChart3, label: "Insights" },
            { to: "/profile", icon: User, label: "Profile" }
          ].map(({ to, icon: Icon, label }) => (
            <NavLink 
              key={to}
              to={to} 
              className={({ isActive }) => `group flex flex-col md:flex-row items-center md:justify-start justify-center w-full md:px-3 py-2 md:py-3 rounded-xl transition-all duration-200 active:scale-95 md:active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${isActive ? 'text-primary bg-primary/10 font-semibold shadow-sm border border-primary/20' : 'text-text-sec hover:text-text-main hover:bg-surface-hover font-medium'}`}
              title={isCollapsed ? label : undefined}
            >
              <Icon size={22} className={`shrink-0 transition-transform duration-200 group-hover:scale-110`} />
              <span className={`text-[10px] md:text-sm mt-1 md:mt-0 md:ml-3 overflow-hidden whitespace-nowrap transition-all duration-200 origin-left ${isCollapsed ? 'md:w-0 md:opacity-0 md:scale-90' : 'md:w-auto md:opacity-100 md:scale-100'}`}>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
};
