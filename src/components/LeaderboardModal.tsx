import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Trophy, Medal, Star, Target, Crown, Loader2, TrendingUp } from 'lucide-react';
import { collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreUtils';

interface LeaderboardEntry {
  id: string;
  email: string;
  totalPoints: number;
  displayName?: string;
}

interface LeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserId?: string;
}

export default function LeaderboardModal({ isOpen, onClose, currentUserId }: LeaderboardModalProps) {
  const [leaders, setLeaders] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isOpen) return;

    const q = query(
      collection(db, 'users'),
      orderBy('totalPoints', 'desc'),
      limit(20)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as LeaderboardEntry[];
      setLeaders(list);
      setLoading(false);
    }, (err) => {
      handleFirestoreError(err, OperationType.GET, 'users');
      setLoading(false);
    });

    return () => unsubscribe();
  }, [isOpen]);

  const getRankIcon = (index: number) => {
    switch (index) {
      case 0: return <Crown className="w-6 h-6 text-amber-400" />;
      case 1: return <Medal className="w-6 h-6 text-slate-300" />;
      case 2: return <Medal className="w-6 h-6 text-amber-700" />;
      default: return <span className="text-xs font-black text-[#4a4a4a] w-6 text-center">{index + 1}</span>;
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }} 
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]"
          />
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-4 md:inset-auto md:top-[10%] md:left-1/2 md:-translate-x-1/2 md:w-[500px] md:max-h-[80vh] bg-[#1a1a1a] border border-[#262626] rounded-3xl shadow-2xl z-[101] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="p-6 border-b border-[#262626] flex items-center justify-between bg-[#1e1e1e]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-amber-400/10 rounded-xl flex items-center justify-center">
                  <Trophy className="w-6 h-6 text-amber-400" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-widest">Global Rankings</h3>
                  <p className="text-[10px] text-[#8e9299] font-bold uppercase tracking-tight">Top Carrom Masters</p>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="p-2 hover:bg-[#262626] rounded-full transition-colors text-[#8e9299] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2 scrollbar-thin scrollbar-thumb-[#333]">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-20 text-[#4a4a4a]">
                  <Loader2 className="w-8 h-8 animate-spin mb-4" />
                  <p className="text-[10px] font-bold uppercase tracking-widest">Calculating Standings...</p>
                </div>
              ) : (
                leaders.map((entry, index) => (
                  <motion.div 
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    key={entry.id}
                    className={cn(
                      "flex items-center justify-between p-4 rounded-2xl border transition-all",
                      entry.id === currentUserId 
                        ? "bg-[#2979ff]/10 border-[#2979ff]/40 shadow-lg shadow-[#2979ff]/5" 
                        : "bg-[#1e1e1e] border-[#262626] hover:border-[#333]"
                    )}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-8 flex justify-center">
                        {getRankIcon(index)}
                      </div>
                      <div className="w-10 h-10 bg-[#262626] rounded-xl flex items-center justify-center border border-[#333]">
                        <Star className={cn(
                          "w-5 h-5",
                          index === 0 ? "text-amber-400" : "text-[#4a4a4a]"
                        )} />
                      </div>
                      <div>
                        <p className={cn(
                          "text-sm font-bold tracking-tight",
                          entry.id === currentUserId ? "text-[#2979ff]" : "text-white"
                        )}>
                          {entry.displayName || entry.email.split('@')[0]}
                          {entry.id === currentUserId && <span className="ml-2 text-[8px] bg-[#2979ff] text-white px-1.5 py-0.5 rounded-full uppercase">You</span>}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                           <TrendingUp className="w-3 h-3 text-emerald-500" />
                           <span className="text-[10px] text-[#4a4a4a] font-bold uppercase tracking-widest">Active Player</span>
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                       <p className="text-[10px] uppercase font-black text-[#4a4a4a] tracking-widest mb-0.5">Total Score</p>
                       <p className="text-lg font-mono font-bold text-white tabular-nums">
                        {entry.totalPoints?.toLocaleString()} <span className="text-[#2979ff] text-xs lowercase">pts</span>
                       </p>
                    </div>
                  </motion.div>
                ))
              )}
            </div>
            
            <div className="p-6 bg-[#1e1e1e] border-t border-[#262626] text-center">
               <p className="text-[8px] text-[#4a4a4a] font-bold uppercase tracking-[0.2em]">
                 Rankings are updated in real-time as you play
               </p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
