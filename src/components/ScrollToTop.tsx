import React, { useState, useEffect } from 'react';
import { ArrowUp } from 'lucide-react';

interface Props {
  containerRef?: React.RefObject<HTMLElement | null>;
}

export const ScrollToTop = ({ containerRef }: Props) => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = (e: Event) => {
      const target = e.target as HTMLElement;
      if (target.scrollTop > 300) {
        setVisible(true);
      } else {
        setVisible(false);
      }
    };

    const targetElement = containerRef?.current || window;
    
    // If no ref is provided, try to find the closest scrollable ancestor, 
    // but in React it's better to explicitly pass the ref.
    targetElement.addEventListener('scroll', handleScroll, { passive: true });
    
    return () => {
      targetElement.removeEventListener('scroll', handleScroll);
    };
  }, [containerRef]);

  const scrollToTop = () => {
    if (containerRef?.current) {
      containerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  if (!visible) return null;

  return (
    <button
      onClick={scrollToTop}
      className="fixed bottom-24 right-4 md:right-6 z-[3000] bg-surface border border-border shadow-sm text-white p-3 rounded-full shadow-xl hover:bg-primary/20 active:scale-95 transition-all duration-300 flex items-center justify-center animate-in fade-in slide-in-from-bottom-4 border border-border hover:border-primary/50"
      title="Scroll to top"
    >
      <ArrowUp size={20} />
    </button>
  );
};
