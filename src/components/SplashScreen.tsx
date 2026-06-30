import { motion } from 'motion/react';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen = ({ onComplete }: SplashScreenProps) => {
  return (
    <motion.div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#050B14] overflow-hidden"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, y: -50, filter: 'blur(10px)' }}
      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      onAnimationComplete={(definition) => {
        // When the exit animation finishes, tell the parent we are completely unmounted
        if (definition && typeof definition === 'object' && 'opacity' in definition && definition.opacity === 0) {
          onComplete();
        }
      }}
    >
      {/* Background ambient glow */}
      <motion.div
        className="absolute w-[800px] h-[800px] rounded-full bg-blue-600/10 blur-[120px]"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1.2, opacity: 1 }}
        transition={{ duration: 2, ease: "easeOut" }}
      />

      {/* Logo Container */}
      <motion.div
        className="relative z-10 flex flex-col items-center"
        initial={{ scale: 0.85, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="relative overflow-hidden rounded-[20%]">
          <motion.img 
            src="/logo.png" 
            alt="Spotlight Logo" 
            className="w-32 h-32 md:w-40 md:h-40 object-cover drop-shadow-[0_0_25px_rgba(37,99,235,0.5)] bg-black/20"
          />
          {/* Sweep light effect over the logo */}
          <motion.div
            className="absolute inset-0 z-20 bg-gradient-to-r from-transparent via-white/50 to-transparent -skew-x-12"
            initial={{ left: '-150%' }}
            animate={{ left: '150%' }}
            transition={{ duration: 1.5, ease: "easeInOut", delay: 0.4 }}
          />
        </div>
        
        <motion.div
          className="mt-6 text-center"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.5, ease: "easeOut" }}
        >
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-white mb-2">
            Spotlight
          </h1>
          <p className="text-blue-400/80 font-medium tracking-widest uppercase text-xs md:text-sm">
            Civic Intelligence
          </p>
        </motion.div>
      </motion.div>
      
      {/* Loading progress bar indicator */}
      <motion.div 
        className="absolute bottom-16 w-48 h-1 bg-white/10 rounded-full overflow-hidden"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8 }}
      >
        <motion.div 
          className="h-full bg-blue-500 rounded-full"
          initial={{ width: "0%" }}
          animate={{ width: "100%" }}
          transition={{ duration: 1.5, ease: "easeInOut" }}
        />
      </motion.div>
    </motion.div>
  );
};
