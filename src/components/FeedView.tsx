import React from 'react';
import type { Issue } from '../types';
import { MapPin, Navigation, CheckCircle, ThumbsUp } from 'lucide-react';
import { getDistance } from '../utils/geo';
import { ScrollToTop } from './ScrollToTop';
import { motion } from 'motion/react';

interface Props {
  issues: Issue[];
  filterContext?: string;
  userLocation?: { lat: number; lng: number } | null;
  onSelectIssue: (issue: Issue) => void;
  onSeeOnMap: (issue: Issue) => void;
  isLoading?: boolean;
}

const formatTimeAgo = (timestamp: any) => {
  if (!timestamp) return '';
  const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp.seconds * 1000);
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'Resolved': return 'bg-status-green';
    case 'Closed': return 'bg-text-sec';
    case 'Verified': return 'bg-status-amber';
    case 'Reopened': return 'bg-purple-500';
    default: return 'bg-status-red';
  }
};

const SkeletonCard = () => (
  <div className="bg-card rounded-2xl border border-border shadow-sm flex flex-col sm:flex-row overflow-hidden animate-pulse">
    <div className="h-48 sm:h-auto sm:w-1/3 sm:min-w-[200px] bg-surface shrink-0" />
    <div className="flex-1 p-5 flex flex-col justify-between">
      <div>
        <div className="flex justify-between items-start mb-2">
          <div className="h-6 bg-surface rounded w-1/2" />
          <div className="h-4 bg-surface rounded w-16" />
        </div>
        <div className="space-y-2 mb-4">
          <div className="h-4 bg-surface rounded w-full" />
          <div className="h-4 bg-surface rounded w-4/5" />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 mt-auto border-t border-border pt-4">
        <div className="flex space-x-4">
          <div className="h-6 bg-surface rounded w-20" />
          <div className="h-6 bg-surface rounded w-16" />
        </div>
        <div className="h-8 bg-surface rounded-full w-20" />
      </div>
    </div>
  </div>
);

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { 
    opacity: 1, 
    y: 0
  }
};

export const FeedView = ({ issues, filterContext, userLocation, onSelectIssue, onSeeOnMap, isLoading = false }: Props) => {
  const scrollRef = React.useRef<HTMLDivElement>(null);

  if (isLoading) {
    return (
      <div className="flex-1 overflow-y-auto bg-surface pb-24 pt-4 px-4 md:px-6 w-full h-full relative">
        <div className="max-w-3xl mx-auto space-y-4">
          {[1, 2, 3].map(i => <SkeletonCard key={i} />)}
        </div>
      </div>
    );
  }

  if (issues.length === 0) {
    const filterName = filterContext && filterContext !== 'All' ? filterContext.toLowerCase() : 'active';
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-text-sec h-full">
        <div className="w-20 h-20 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-5 shadow-sm">
          <CheckCircle size={36} />
        </div>
        <h3 className="font-bold text-xl text-text-main">All clear!</h3>
        <p className="text-sm mt-2 text-text-sec">No {filterName} issues found in this area.</p>
      </div>
    );
  }

  return (
    <div ref={scrollRef} className="flex-1 overflow-y-auto bg-surface pb-24 pt-4 px-4 md:px-6 w-full h-full relative scroll-smooth">
      <ScrollToTop containerRef={scrollRef} />
      
      <motion.div 
        className="max-w-3xl mx-auto space-y-4"
        initial="hidden"
        animate="visible"
        variants={{
          visible: {
            transition: { staggerChildren: 0.05 }
          }
        }}
      >
        {issues.map((issue) => {
          let distance = '';
          if (userLocation && issue.location) {
            const distKm = getDistance(userLocation.lat, userLocation.lng, issue.location.latitude, issue.location.longitude);
            distance = distKm < 1 ? `${Math.round(distKm * 1000)}m away` : `${distKm.toFixed(1)}km away`;
          }

          return (
            <motion.div 
              key={issue.id} 
              variants={itemVariants}
              className="group bg-card rounded-2xl overflow-hidden shadow-sm border border-border hover:border-primary/50 transition-all duration-200 hover:-translate-y-[2px] cursor-pointer flex flex-col sm:flex-row relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              onClick={() => onSelectIssue(issue)}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectIssue(issue);
                }
              }}
            >
              {/* Image Section */}
              <div className="relative h-48 sm:h-auto sm:w-1/3 sm:min-w-[200px] overflow-hidden shrink-0 border-b sm:border-b-0 sm:border-r border-border">
                <img 
                  src={issue.imageUrl} 
                  alt={issue.category} 
                  className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 bg-surface"
                  onError={(e) => { e.currentTarget.src = 'https://placehold.co/800x400/120000/9ca3af?text=Image+Unavailable'; }}
                />
                
                <div className="absolute top-3 left-3 flex items-center bg-card/90 backdrop-blur-md px-2.5 py-1 rounded-full border border-border shadow-sm">
                  <span className={`w-2 h-2 rounded-full mr-1.5 ${getStatusColor(issue.status)}`} />
                  <span className="text-xs font-semibold text-text-main capitalize">
                    {issue.status}
                  </span>
                </div>
              </div>

              {/* Content Section */}
              <div className="flex-1 p-5 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-bold text-lg text-text-main leading-tight group-hover:text-primary transition-colors duration-200">
                      {issue.category}
                    </h3>
                    <span className="text-xs font-medium text-text-sec whitespace-nowrap ml-2">
                      {formatTimeAgo(issue.createdAt)}
                    </span>
                  </div>
                  
                  <p className="text-text-sec text-sm line-clamp-2 mb-4 leading-relaxed">
                    {issue.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 mt-auto border-t border-border pt-4">
                  <div className="flex items-center space-x-4 text-xs font-medium text-text-sec">
                    {distance && (
                      <div className="flex items-center text-primary bg-primary/10 border border-primary/20 px-2.5 py-1 rounded-lg">
                        <MapPin size={14} className="mr-1.5" />
                        {distance}
                      </div>
                    )}
                    <div className="flex items-center">
                      <ThumbsUp size={14} className="mr-1.5" />
                      {issue.verificationCount} verifies
                    </div>
                  </div>

                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      onSeeOnMap(issue);
                    }}
                    className="flex items-center space-x-1.5 text-sm font-bold text-text-main bg-surface hover:bg-surface-hover active:scale-95 px-3.5 py-1.5 rounded-full border border-border hover:border-primary/30 shadow-sm transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <Navigation size={14} />
                    <span>Map</span>
                  </button>
                </div>
              </div>
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
};
