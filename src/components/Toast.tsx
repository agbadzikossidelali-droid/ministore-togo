import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const Toast: React.FC = () => {
  const { toastMessage } = useStore();

  return (
    <AnimatePresence>
      {toastMessage && (
        <motion.div
          key={toastMessage}
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{
            opacity: 1,
            y: 0,
            scale: 1,
            transition: { duration: 0.18, ease: [0.16, 1, 0.3, 1] }
          }}
          exit={{
            opacity: 0,
            y: 8,
            scale: 0.98,
            transition: { duration: 0.14, ease: [0.4, 0, 1, 1] }
          }}
          className="fixed bottom-6 right-6 z-50 max-w-sm bg-[#0B291B] text-white px-4 py-3 rounded-xl shadow-xl border border-emerald-700/60 flex items-center gap-3"
        >
          <CheckCircle2 className="w-5 h-5 text-[#EAB308] shrink-0" />
          <span className="text-xs font-semibold leading-tight">{toastMessage}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
