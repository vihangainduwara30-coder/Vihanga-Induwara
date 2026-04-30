import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, History, Trophy, TrendingUp, TrendingDown, Clock, Target, CreditCard, PlayCircle, Landmark, CheckCircle2, AlertCircle, Timer, Wallet, Eye } from 'lucide-react';
import { collection, query, where, orderBy, limit, onSnapshot, Timestamp } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreUtils';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface GameHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface GameRecord {
  id: string;
  betAmount: number;
  outcome: number;
  score: {
    white: number;
    black: number;
    queen: number;
  };
  accountType: 'real' | 'demo';
  isFreePlay: boolean;
  createdAt: Timestamp;
}

interface WithdrawalRecord {
  id: string;
  amount: number;
  bankDetails: {
    bank: string;
    accountNumber: string;
    name: string;
  };
  status: 'pending' | 'approved' | 'rejected';
  createdAt: Timestamp;
}

interface DepositRecord {
  id: string;
  amount: number;
  receiptImage: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: Timestamp;
}

export default function GameHistoryModal({ isOpen, onClose }: GameHistoryModalProps) {
  const [activeTab, setActiveTab] = useState<'matches' | 'withdrawals' | 'deposits'>('matches');
  const [games, setGames] = useState<GameRecord[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [deposits, setDeposits] = useState<DepositRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReceipt, setSelectedReceipt] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !auth.currentUser) return;

    setLoading(true);
    
    let unsubscribe: () => void;

    if (activeTab === 'matches') {
      const q = query(
        collection(db, 'games'),
        where('userId', '==', auth.currentUser.uid),
        orderBy('createdAt', 'desc'),
        limit(20)
      );

      unsubscribe = onSnapshot(q, (snapshot) => {
        const gameList = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as GameRecord[];
        setGames(gameList);
        setLoading(false);
      }, (err) => {
        handleFirestoreError(err, OperationType.GET, 'games');
        setLoading(false);
      });
    } else if (activeTab === 'withdrawals') {
      const q = query(
        collection(db, 'withdrawals'),
        where('userId', '==', auth.currentUser.uid),
        orderBy('createdAt', 'desc'),
        limit(20)
      );

      unsubscribe = onSnapshot(q, (snapshot) => {
        const withdrawList = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as WithdrawalRecord[];
        setWithdrawals(withdrawList);
        setLoading(false);
      }, (err) => {
        handleFirestoreError(err, OperationType.GET, 'withdrawals');
        setLoading(false);
      });
    } else {
      const q = query(
        collection(db, 'deposits'),
        where('userId', '==', auth.currentUser.uid),
        orderBy('createdAt', 'desc'),
        limit(20)
      );

      unsubscribe = onSnapshot(q, (snapshot) => {
        const depositList = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as DepositRecord[];
        setDeposits(depositList);
        setLoading(false);
      }, (err) => {
        handleFirestoreError(err, OperationType.GET, 'deposits');
        setLoading(false);
      });
    }

    return () => unsubscribe && unsubscribe();
  }, [isOpen, activeTab]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[150] cursor-pointer"
          />
          
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-2xl bg-[#1a1a1a] border border-[#333] rounded-3xl shadow-2xl z-[151] overflow-hidden"
          >
            <div className="p-8">
              <div className="flex justify-between items-center mb-8">
                <div>
                  <h2 className="text-2xl font-bold text-white flex items-center gap-3">
                    <History className="w-6 h-6 text-[#2979ff]" />
                    Match History
                  </h2>
                  <p className="text-[10px] text-[#8e9299] uppercase tracking-widest mt-1 font-bold">Your recent activity</p>
                </div>
                <button onClick={onClose} className="p-2 hover:bg-[#262626] rounded-full transition-colors text-[#8e9299] hover:text-white">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex p-1 bg-[#262626] rounded-2xl mb-6">
                <button 
                  onClick={() => setActiveTab('matches')}
                  className={cn(
                    "flex-1 py-3 px-4 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2",
                    activeTab === 'matches' ? "bg-[#2979ff] text-white shadow-lg" : "text-[#8e9299] hover:text-white"
                  )}
                >
                  <Trophy className="w-3 h-3" />
                  Matches
                </button>
                <button 
                  onClick={() => setActiveTab('deposits')}
                  className={cn(
                    "flex-1 py-3 px-4 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2",
                    activeTab === 'deposits' ? "bg-[#2979ff] text-white shadow-lg" : "text-[#8e9299] hover:text-white"
                  )}
                >
                  <Wallet className="w-3 h-3" />
                  Deposits
                  {deposits.some(d => d.status === 'pending') && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse ml-1" />
                  )}
                </button>
                <button 
                  onClick={() => setActiveTab('withdrawals')}
                  className={cn(
                    "flex-1 py-3 px-4 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2",
                    activeTab === 'withdrawals' ? "bg-[#2979ff] text-white shadow-lg" : "text-[#8e9299] hover:text-white"
                  )}
                >
                  <Landmark className="w-3 h-3" />
                  Withdrawals
                  {withdrawals.some(w => w.status === 'pending') && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse ml-1" />
                  )}
                </button>
              </div>

              {(activeTab === 'withdrawals' || activeTab === 'deposits') && (
                <div className="flex items-center gap-2 mb-4 px-4 py-2 bg-[#2979ff]/5 rounded-xl border border-[#2979ff]/10">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#2979ff] opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[#2979ff]"></span>
                  </span>
                  <span className="text-[10px] text-[#2979ff] font-bold uppercase tracking-widest">Real-time update stream active</span>
                </div>
              )}

              <div className="max-h-[60vh] overflow-y-auto space-y-3 pr-2 scrollbar-thin scrollbar-thumb-[#333]">
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-4">
                        <div className="w-12 h-12 border-2 border-[#2979ff] border-t-transparent rounded-full animate-spin" />
                        <p className="text-xs text-[#4a4a4a] uppercase tracking-widest font-bold">Loading Records...</p>
                    </div>
                ) : activeTab === 'matches' ? (
                  games.length === 0 ? (
                    <div className="text-center py-20 grayscale opacity-30">
                      <History className="w-16 h-16 mx-auto mb-4 text-[#4a4a4a]" />
                      <p className="text-xs uppercase tracking-widest font-bold text-[#4a4a4a]">No matches played yet</p>
                    </div>
                  ) : (
                    games.map((game) => (
                      <div key={game.id} className="bg-[#1e1e1e] border border-[#262626] rounded-2xl p-5 hover:border-[#333] transition-all group">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-4">
                            <div className={cn(
                              "w-10 h-10 rounded-xl flex items-center justify-center",
                              game.outcome > 0 ? "bg-emerald-500/10" : "bg-red-500/10"
                            )}>
                              {game.outcome > 0 ? (
                                <TrendingUp className="w-5 h-5 text-emerald-400" />
                              ) : (
                                  <TrendingDown className="w-5 h-5 text-red-400" />
                              )}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                  <span className={cn(
                                      "text-sm font-bold uppercase tracking-tight",
                                      game.outcome > 0 ? "text-emerald-400" : "text-red-400"
                                  )}>
                                      {game.outcome > 0 ? "Winner" : "Defeat"}
                                  </span>
                                  <span className={cn(
                                      "px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest",
                                      game.accountType === 'real' ? "bg-amber-500/10 text-amber-500 border border-amber-500/20" : "bg-blue-500/10 text-blue-500 border border-blue-500/20"
                                  )}>
                                      {game.isFreePlay ? "Free Play" : `${game.accountType} acc`}
                                  </span>
                              </div>
                              <div className="flex items-center gap-3 mt-1">
                                  <span className="flex items-center gap-1.5 text-[10px] text-[#4a4a4a] font-bold">
                                      <Clock className="w-3 h-3" />
                                      {game.createdAt?.toDate().toLocaleString()}
                                  </span>
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] uppercase font-black text-[#4a4a4a] tracking-widest mb-1">Profit / Loss</p>
                            <p className={cn(
                              "text-lg font-mono font-bold leading-none",
                              game.outcome > 0 ? "text-emerald-400" : "text-red-400"
                            )}>
                              {game.outcome > 0 ? `+₨ ${game.outcome}` : `-₨ ${game.betAmount}`}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-4 gap-2 pt-4 border-t border-[#262626]">
                          <div className="bg-[#141414] p-2 rounded-xl text-center">
                              <p className="text-[8px] text-[#4a4a4a] uppercase font-bold mb-1">Bet</p>
                              <div className="flex items-center justify-center gap-1">
                                  <CreditCard className="w-2.5 h-2.5 text-[#8e9299]" />
                                  <span className="text-xs font-mono text-white">₨ {game.betAmount}</span>
                              </div>
                          </div>
                          <div className="bg-[#141414] p-2 rounded-xl text-center">
                              <p className="text-[8px] text-[#4a4a4a] uppercase font-bold mb-1">Points</p>
                              <div className="flex items-center justify-center gap-1">
                                  <Target className="w-2.5 h-2.5 text-amber-400" />
                                  <span className="text-xs font-mono text-white">{(game.score.white + game.score.black + game.score.queen)}</span>
                              </div>
                          </div>
                          <div className="bg-[#141414] p-2 rounded-xl text-center">
                              <p className="text-[8px] text-[#4a4a4a] uppercase font-bold mb-1">White</p>
                              <div className="flex items-center justify-center gap-1">
                                  <PlayCircle className="w-2.5 h-2.5 text-white" />
                                  <span className="text-xs font-mono text-white">{game.score.white / 20}</span>
                              </div>
                          </div>
                          <div className="bg-[#141414] p-2 rounded-xl text-center">
                              <p className="text-[8px] text-[#4a4a4a] uppercase font-bold mb-1">Black</p>
                              <div className="flex items-center justify-center gap-1">
                                  <PlayCircle className="w-2.5 h-2.5 text-[#4a4a4a]" />
                                  <span className="text-xs font-mono text-white">{game.score.black / 10}</span>
                              </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )
                ) : activeTab === 'withdrawals' ? (
                  withdrawals.length === 0 ? (
                    <div className="text-center py-20 grayscale opacity-30">
                      <Landmark className="w-16 h-16 mx-auto mb-4 text-[#4a4a4a]" />
                      <p className="text-xs uppercase tracking-widest font-bold text-[#4a4a4a]">No withdrawal requests yet</p>
                    </div>
                  ) : (
                    withdrawals.map((withdraw) => (
                      <div key={withdraw.id} className="bg-[#1e1e1e] border border-[#262626] rounded-2xl p-5 hover:border-[#333] transition-all group">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center gap-4">
                            <div className={cn(
                              "w-10 h-10 rounded-xl flex items-center justify-center",
                              withdraw.status === 'approved' ? "bg-emerald-500/10" : 
                              withdraw.status === 'rejected' ? "bg-red-500/10" : "bg-amber-500/10 animate-pulse"
                            )}>
                              {withdraw.status === 'approved' ? (
                                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                              ) : withdraw.status === 'rejected' ? (
                                <AlertCircle className="w-5 h-5 text-red-400" />
                              ) : (
                                <Timer className="w-5 h-5 text-amber-400" />
                              )}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                  <span className={cn(
                                      "text-sm font-bold uppercase tracking-tight",
                                      withdraw.status === 'approved' ? "text-emerald-400" : 
                                      withdraw.status === 'rejected' ? "text-red-400" : "text-amber-400"
                                  )}>
                                      {withdraw.status}
                                  </span>
                                  {withdraw.status === 'pending' && (
                                    <span className="flex items-center gap-1">
                                      <span className="w-1 h-1 rounded-full bg-amber-400 animate-ping" />
                                      <span className="text-[8px] text-amber-500/50 font-black uppercase tracking-widest">Awaiting Review</span>
                                    </span>
                                  )}
                              </div>
                              <div className="flex items-center gap-3 mt-1 text-[10px] text-[#4a4a4a] font-bold">
                                <Clock className="w-3 h-3" />
                                {withdraw.createdAt?.toDate().toLocaleString()}
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] uppercase font-black text-[#4a4a4a] tracking-widest mb-1">Amount</p>
                            <p className="text-lg font-mono font-bold text-white">₨ {withdraw.amount.toLocaleString()}</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 pt-4 border-t border-[#262626]">
                          <div className="flex flex-col text-[10px]">
                            <span className="text-[#4a4a4a] font-bold uppercase tracking-widest">Bank</span>
                            <span className="text-white font-medium truncate">{withdraw.bankDetails.bank}</span>
                          </div>
                          <div className="flex flex-col text-[10px]">
                            <span className="text-[#4a4a4a] font-bold uppercase tracking-widest">Account</span>
                            <span className="text-white font-medium truncate">{withdraw.bankDetails.accountNumber}</span>
                          </div>
                          <div className="flex flex-col text-[10px]">
                            <span className="text-[#4a4a4a] font-bold uppercase tracking-widest">Owner</span>
                            <span className="text-white font-medium truncate">{withdraw.bankDetails.name}</span>
                          </div>
                        </div>
                      </div>
                    ))
                  )
                ) : (
                  deposits.length === 0 ? (
                    <div className="text-center py-20 grayscale opacity-30">
                      <Wallet className="w-16 h-16 mx-auto mb-4 text-[#4a4a4a]" />
                      <p className="text-xs uppercase tracking-widest font-bold text-[#4a4a4a]">No deposit requests yet</p>
                    </div>
                  ) : (
                    deposits.map((deposit) => (
                      <div key={deposit.id} className="bg-[#1e1e1e] border border-[#262626] rounded-2xl p-5 hover:border-[#333] transition-all group">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className={cn(
                              "w-10 h-10 rounded-xl flex items-center justify-center",
                              deposit.status === 'approved' ? "bg-emerald-500/10" : 
                              deposit.status === 'rejected' ? "bg-red-500/10" : "bg-amber-500/10 animate-pulse"
                            )}>
                              {deposit.status === 'approved' ? (
                                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                              ) : deposit.status === 'rejected' ? (
                                <AlertCircle className="w-5 h-5 text-red-400" />
                              ) : (
                                <Timer className="w-5 h-5 text-amber-400" />
                              )}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                  <span className={cn(
                                      "text-sm font-bold uppercase tracking-tight",
                                      deposit.status === 'approved' ? "text-emerald-400" : 
                                      deposit.status === 'rejected' ? "text-red-400" : "text-amber-400"
                                  )}>
                                      {deposit.status}
                                  </span>
                              </div>
                              <div className="flex items-center gap-3 mt-1 text-[10px] text-[#4a4a4a] font-bold">
                                <Clock className="w-3 h-3" />
                                {deposit.createdAt?.toDate().toLocaleString()}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-6">
                            <button 
                              onClick={() => setSelectedReceipt(deposit.receiptImage)}
                              className="p-2 bg-[#262626] hover:bg-[#333] rounded-xl text-[#8e9299] hover:text-white transition-all flex items-center gap-2 border border-[#333]"
                            >
                              <Eye className="w-4 h-4" />
                              <span className="text-[10px] font-bold uppercase tracking-widest hidden sm:inline">Receipt</span>
                            </button>
                            <div className="text-right">
                              <p className="text-[10px] uppercase font-black text-[#4a4a4a] tracking-widest mb-1">Amount</p>
                              <p className="text-lg font-mono font-bold text-white">₨ {deposit.amount.toLocaleString()}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))
                  )
                )}
              </div>

              <div className="mt-8 pt-6 border-t border-[#262626] flex items-center justify-between">
                <p className="text-[10px] text-[#4a4a4a] uppercase tracking-[0.2em] font-bold flex items-center gap-2">
                  <Clock className="w-3 h-3" />
                  Showing last 20 {activeTab}
                </p>
                {activeTab === 'matches' && (
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-emerald-400" />
                      <span className="text-[10px] text-[#8e9299] uppercase font-bold tracking-widest">Real Wins</span>
                    </div>
                     <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-blue-400" />
                      <span className="text-[10px] text-[#8e9299] uppercase font-bold tracking-widest">Demo / Free</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}

      {/* Receipt Viewer Overlay */}
      <AnimatePresence>
        {selectedReceipt && (
          <>
            <motion.div 
               initial={{ opacity: 0 }}
               animate={{ opacity: 1 }}
               exit={{ opacity: 0 }}
               onClick={() => setSelectedReceipt(null)}
               className="fixed inset-0 bg-black/95 z-[200] cursor-pointer flex items-center justify-center p-8"
            >
              <button 
                onClick={() => setSelectedReceipt(null)}
                className="absolute top-8 right-8 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-all"
              >
                <X className="w-8 h-8" />
              </button>
              <img 
                src={selectedReceipt} 
                alt="Deposit Receipt" 
                className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </AnimatePresence>
  );
}
