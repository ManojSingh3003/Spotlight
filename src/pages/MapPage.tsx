import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, useMap, ZoomControl, AttributionControl } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { useGeolocation } from '../hooks/useGeolocation';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { getDistance } from '../utils/geo';
import L from 'leaflet';
import { Plus, List, Map as MapIcon, LocateFixed } from 'lucide-react';
import { ReportIssueModal } from '../components/ReportIssueModal';
import { IssueDetailModal } from '../components/IssueDetailModal';
import { FeedView } from '../components/FeedView';
import { CityPulsePanel } from '../components/CityPulsePanel';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { Issue } from '../types';

// Fix default icon path issues with webpack/vite
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Custom icons based on status
const createIcon = (color: string) => new L.Icon({
  iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const redIcon = createIcon('red');
const goldIcon = createIcon('gold');
const greenIcon = createIcon('green');
const greyIcon = createIcon('grey');
const violetIcon = createIcon('violet');

const userLocationIcon = new L.DivIcon({
  className: 'bg-transparent',
  html: `
    <div class="relative flex items-center justify-center w-6 h-6">
      <div class="absolute w-full h-full bg-blue-500 rounded-full animate-ping opacity-50"></div>
      <div class="relative w-3.5 h-3.5 bg-blue-600 border-2 border-white rounded-full shadow-[0_0_8px_rgba(37,99,235,0.8)]"></div>
    </div>
  `,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

const LocationMarker = ({ coords }: { coords: { lat: number, lng: number } }) => {
  const map = useMap();
  React.useEffect(() => {
    map.flyTo(coords, map.getZoom());
  }, [coords, map]);

  return (
    <Marker position={coords} icon={userLocationIcon}>
      <Popup className="font-sans font-medium">You are here</Popup>
    </Marker>
  );
};

const IssueZoomController = ({ issue }: { issue: Issue | null }) => {
  const map = useMap();
  useEffect(() => {
    if (issue && issue.location) {
      map.flyTo([issue.location.latitude, issue.location.longitude], 17, { animate: true, duration: 1.2 });
    }
  }, [issue, map]);
  return null;
};

const RecenterController = ({ coords, trigger }: { coords: { lat: number, lng: number }, trigger: number }) => {
  const map = useMap();
  useEffect(() => {
    if (trigger > 0) {
      map.flyTo(coords, 15, { animate: true, duration: 1.2 });
    }
  }, [trigger, coords, map]);
  return null;
};

export const MapPage = () => {
  const { user, role } = useAuth();
  const { theme } = useTheme();
  const { coords, loading, error } = useGeolocation();
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isCityPulseOpen, setIsCityPulseOpen] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [isLoadingIssues, setIsLoadingIssues] = useState(true);
  const [filter, setFilter] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'map' | 'feed'>('map');
  const [recenterTrigger, setRecenterTrigger] = useState(0);
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const issueId = searchParams.get('issue');
    if (issueId && issues.length > 0) {
      const found = issues.find(i => i.id === issueId);
      if (found && (!selectedIssue || selectedIssue.id !== found.id)) {
        setSelectedIssue(found);
      }
    }
  }, [searchParams, issues, selectedIssue]);

  useEffect(() => {
    const q = query(collection(db, 'issues'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedIssues = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Issue[];
      setIssues(fetchedIssues);
      setIsLoadingIssues(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) return <div className="flex h-full items-center justify-center text-text-sec">Locating you...</div>;
  if (error || !coords) return (
    <div className="flex flex-col h-full items-center justify-center p-6 text-center bg-surface">
      <h2 className="text-xl font-bold mb-2 text-status-red">Location Required</h2>
      <p className="text-text-sec mb-6">Spotlight needs your location to find nearby issues. Please enable location services.</p>
      <button onClick={() => window.location.reload()} className="bg-primary text-white px-6 py-2 rounded-lg font-semibold hover:bg-blue-700">
        Retry
      </button>
    </div>
  );

  const filteredIssues = issues.filter(issue => {
    if (filter === 'All') return true;
    if (filter === 'Reported') return issue.status === 'Reported' || issue.status === 'Reopened';
    return issue.status === filter;
  });

  const feedIssues = filteredIssues.filter(issue => {
    if (!coords || !issue.location) return false;
    const dist = getDistance(coords.lat, coords.lng, issue.location.latitude, issue.location.longitude);
    return dist <= 50.0; // Show everything within 50km
  }).sort((a, b) => {
    if (!coords || !a.location || !b.location) return 0;
    const distA = getDistance(coords.lat, coords.lng, a.location.latitude, a.location.longitude);
    const distB = getDistance(coords.lat, coords.lng, b.location.latitude, b.location.longitude);
    return distA - distB; // Sort by closest first
  });

  return (
    <div className="relative w-full h-full">
      <div className="absolute top-4 left-0 right-32 z-[1000] pl-4 flex justify-between items-start pointer-events-none gap-2">
        <div className="flex space-x-2 overflow-x-auto pb-2 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] pointer-events-auto max-w-[75%]">
          {['All', 'Reported', 'Verified', 'Resolved'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-5 py-2 rounded-full text-sm font-medium tracking-wide whitespace-nowrap transition-all duration-300 ${
                filter === f 
                  ? 'bg-primary text-white shadow-sm border border-primary/50' 
                  : 'bg-surface border border-border text-text-sec hover:text-text-main hover:bg-surface-hover shadow-sm'
              }`}
            >
              {f === 'Reported' ? 'Active' : f}
            </button>
          ))}
        </div>

        <button 
          onClick={() => setIsCityPulseOpen(true)}
          className="pointer-events-auto bg-surface border border-border text-text-main px-5 py-2 rounded-full text-sm font-medium tracking-wide hover:bg-surface-hover hover:border-primary/50 active:scale-95 transition-all duration-200 flex items-center shrink-0 shadow-sm"
        >
          <span className="mr-2 text-amber-400">⚡</span> City Pulse
        </button>
      </div>
      <div className={`absolute inset-0 transition-opacity duration-300 ${viewMode === 'map' ? 'opacity-100 z-0' : 'opacity-0 -z-10 pointer-events-none'}`}>
        <MapContainer 
          center={coords} 
          zoom={15} 
          scrollWheelZoom={true} 
          style={{ height: "100%", width: "100%", zIndex: 0 }}
          zoomControl={false}
          attributionControl={false}
        >
          <AttributionControl position="bottomright" />
          <TileLayer
            url={`https://{s}.basemaps.cartocdn.com/${theme === 'dark' ? 'dark_all' : 'light_all'}/{z}/{x}/{y}{r}.png`}
          />
          <LocationMarker coords={coords} />
          <IssueZoomController issue={selectedIssue} />
          <RecenterController coords={coords} trigger={recenterTrigger} />

          {filteredIssues.map(issue => {
            const icon = issue.status === 'Resolved' ? greenIcon :
                         issue.status === 'Closed' ? greyIcon :
                         issue.status === 'Verified' ? goldIcon : 
                         issue.status === 'Reopened' ? violetIcon : redIcon;
            
            return (
              <Marker 
                key={issue.id} 
                position={[issue.location.latitude, issue.location.longitude]}
                icon={icon}
                eventHandlers={{
                  click: () => setSelectedIssue(issue)
                }}
              />
            );
          })}
        </MapContainer>
      </div>

      <div className={`absolute inset-0 pt-16 z-[50] transition-transform duration-500 ease-out bg-surface ${viewMode === 'feed' ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0 pointer-events-none'}`}>
        <FeedView 
          issues={feedIssues}
          filterContext={filter}
          userLocation={coords}
          onSelectIssue={(issue) => setSelectedIssue(issue)}
          onSeeOnMap={(issue) => {
            setSelectedIssue(issue);
            setViewMode('map');
          }}
          isLoading={isLoadingIssues}
        />
      </div>

      {filteredIssues.length === 0 && viewMode === 'map' && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-[1000] bg-surface text-text-main text-sm px-6 py-3.5 rounded-full shadow-lg border border-border text-center animate-in fade-in slide-in-from-bottom-4 duration-300 font-medium whitespace-nowrap">
          Looking good! No {filter !== 'All' ? filter.toLowerCase() : 'active'} issues nearby.
        </div>
      )}

      {/* Floating Toggle Button (List / Map) */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-[1000]">
        <button 
          onClick={() => setViewMode(viewMode === 'map' ? 'feed' : 'map')}
          className="bg-surface text-text-main px-6 py-3.5 rounded-full hover:bg-surface-hover hover:border-primary/50 active:scale-95 hover:-translate-y-[1px] transition-all duration-200 flex items-center space-x-2.5 font-medium text-sm tracking-wide border border-border shadow-md"
        >
          {viewMode === 'map' ? (
            <>
              <List size={18} />
              <span>List View</span>
            </>
          ) : (
            <>
              <MapIcon size={18} />
              <span>Map View</span>
            </>
          )}
        </button>
      </div>
      
      <button 
        onClick={() => setRecenterTrigger(prev => prev + 1)}
        className={`absolute bottom-24 right-4 md:right-6 z-[1000] bg-surface text-text-sec p-3.5 rounded-full hover:text-primary hover:bg-surface-hover hover:border-primary/50 shadow-md active:scale-95 hover:-translate-y-[1px] transition-all duration-200 flex items-center justify-center border border-border ${viewMode === 'feed' ? 'translate-y-24 opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'}`}
        title="Recenter to My Location"
      >
        <LocateFixed size={22} />
      </button>

      <button 
        onClick={() => setIsReportOpen(true)}
        className={`absolute bottom-6 right-4 md:right-6 z-[1000] bg-primary text-white p-4 rounded-full shadow-lg border border-primary-hover hover:bg-primary-hover active:scale-95 hover:-translate-y-[2px] transition-all duration-200 flex items-center justify-center ${viewMode === 'feed' ? 'translate-y-24 opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'}`}
      >
        <Plus size={24} />
      </button>

      <ReportIssueModal  
        isOpen={isReportOpen}  
        onClose={() => setIsReportOpen(false)} 
        location={coords} 
      />

      <IssueDetailModal 
        key={selectedIssue?.id || 'empty'}
        issue={selectedIssue}
        userLocation={coords}
        onClose={() => {
          setSelectedIssue(null);
          setSearchParams(new URLSearchParams());
        }}
      />

      <CityPulsePanel 
        isOpen={isCityPulseOpen}
        onClose={() => setIsCityPulseOpen(false)}
        issues={issues}
      />
    </div>
  );
};
