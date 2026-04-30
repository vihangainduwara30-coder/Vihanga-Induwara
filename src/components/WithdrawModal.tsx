import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Landmark, ArrowRight, ShieldAlert, CheckCircle2, Loader2, Wallet } from 'lucide-react';
import { doc, updateDoc, serverTimestamp, increment, addDoc, collection } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreUtils';

interface WithdrawModalProps {
  isOpen: boolean;
  onClose: () => void;
  balance: number;
}

export default function WithdrawModal({ isOpen, onClose, balance }: WithdrawModalProps) {
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [amount, setAmount] = useState('');
  const [bankDetails, setBankDetails] = useState({
    bank: '',
    accountNumber: '',
    name: ''
  });
  const [error, setError] = useState<string | null>(null);

  const MIN_BALANCE = 500;
  const MIN_WITHDRAW_THRESHOLD = 2500; // 500 + 2000
  const withdrawableAmount = Math.max(0, balance - MIN_BALANCE);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    setError(null);

    const withdrawVal = parseFloat(amount);
    if (isNaN(withdrawVal) || withdrawVal <= 0) {
      setError("Please enter a valid amount");
      return;
    }

    if (balance < MIN_WITHDRAW_THRESHOLD) {
      setError(`Minimum balance to withdraw is Rs. ${MIN_WITHDRAW_THRESHOLD}. You need ${MIN_WITHDRAW_THRESHOLD - balance} more.`);
      return;
    }

    if (withdrawVal > withdrawableAmount) {
      setError(`You can only withdraw up to Rs. ${withdrawableAmount} to keep your Rs. ${MIN_BALANCE} minimum deposit.`);
      return;
    }

    setLoading(true);
    try {
      // 1. Create Withdrawal Request (System log/Admin view)
      await addDoc(collection(db, 'withdrawals'), {
        userId: auth.currentUser.uid,
        amount: withdrawVal,
        bankDetails,
        status: 'pending',
        createdAt: serverTimestamp()
      });

      // 2. Deduct from balance
      const userRef = doc(db, 'users', auth.currentUser.uid);
      await updateDoc(userRef, {
        balance: increment(-withdrawVal),
        updatedAt: serverTimestamp()
      });

      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        onClose();
        setAmount('');
        setBankDetails({ bank: '', accountNumber: '', name: '' });
      }, 3000);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'withdrawals');
    } finally {
      setLoading(false);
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
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[120] cursor-pointer"
          />
          
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg bg-[#1a1a1a] border border-[#333] rounded-3xl shadow-2xl z-[121] overflow-hidden"
          >
            <div className="p-8">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                    <Landmark className="w-6 h-6 text-[#2979ff]" />
                    Withdraw Funds
                  </h2>
                  <p className="text-[10px] text-[#8e9299] uppercase tracking-widest mt-1 font-bold">Transfer to Bank Account</p>
                </div>
                <button onClick={onClose} className="p-2 hover:bg-[#262626] rounded-full transition-colors text-[#8e9299] hover:text-white">
                  <X className="w-6 h-6" />
                </button>
              </div>

              {success ? (
                <div className="text-center py-12">
                  <div className="w-20 h-20 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500" />
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">Withdrawal Requested!</h3>
                  <p className="text-sm text-[#8e9299]">Your request for Rs. {amount} is being processed. Funds will arrive within 24 hours.</p>
                </div>
              ) : (
                <>
                  <div className="bg-[#262626] rounded-2xl p-6 mb-6 grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-[10px] uppercase font-bold tracking-widest text-[#4a4a4a] mb-1">Total Balance</p>
                      <p className="text-xl font-bold text-white">₨ {balance.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase font-bold tracking-widest text-[#4a4a4a] mb-1">Withdrawable</p>
                      <p className="text-xl font-bold text-emerald-400">₨ {withdrawableAmount.toLocaleString()}</p>
                    </div>
                  </div>

                  {balance < MIN_WITHDRAW_THRESHOLD && (
                    <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 mb-6 flex items-start gap-4">
                      <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                      <p className="text-xs text-amber-100 leading-relaxed">
                        Notice: You must have at least <span className="font-bold">Rs. 2,500</span> in your account (Rs. 500 Min. Balance + Rs. 2,000 for withdrawal) to initiate a payout.
                      </p>
                    </div>
                  )}

                  <form onSubmit={handleSubmit} className="space-y-4">
                    {error && <p className="text-xs text-red-500 font-medium px-1">{error}</p>}
                    
                    <div className="space-y-2">
                        <label className="text-[10px] uppercase tracking-widest text-[#4a4a4a] font-bold ml-1">Payout Amount (LKR)</label>
                        <div className="relative">
                            <Wallet className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4a4a4a]" />
                            <input
                            type="number"
                            required
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            placeholder="Min Rs. 100"
                            className="w-full bg-[#1e1e1e] border border-[#262626] rounded-xl py-3 pl-12 pr-4 text-sm focus:outline-none focus:border-[#2979ff] transition-colors"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                         <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-widest text-[#4a4a4a] font-bold ml-1">Bank Name</label>
                            <input
                                type="text"
                                required
                                value={bankDetails.bank}
                                onChange={(e) => setBankDetails(prev => ({ ...prev, bank: e.target.value }))}
                                placeholder="Bank Name"
                                className="w-full bg-[#1e1e1e] border border-[#262626] rounded-xl py-3 px-4 text-sm focus:outline-none focus:border-[#2979ff] transition-colors"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] uppercase tracking-widest text-[#4a4a4a] font-bold ml-1">Owner's Name</label>
                            <input
                                type="text"
                                required
                                value={bankDetails.name}
                                onChange={(e) => setBankDetails(prev => ({ ...prev, name: e.target.value }))}
                                placeholder="Owner's Name"
                                className="w-full bg-[#1e1e1e] border border-[#262626] rounded-xl py-3 px-4 text-sm focus:outline-none focus:border-[#2979ff] transition-colors"
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-[10px] uppercase tracking-widest text-[#4a4a4a] font-bold ml-1">Bank Account Number</label>
                        <input
                            type="text"
                            required
                            value={bankDetails.accountNumber}
                            onChange={(e) => setBankDetails(prev => ({ ...prev, accountNumber: e.target.value }))}
                            placeholder="Bank Account Number"
                            className="w-full bg-[#1e1e1e] border border-[#262626] rounded-xl py-3 px-4 text-sm focus:outline-none focus:border-[#2979ff] transition-colors"
                        />
                    </div>

                    <button
                      type="submit"
                      disabled={loading || balance < MIN_WITHDRAW_THRESHOLD}
                      className="w-full py-4 bg-[#2979ff] hover:bg-[#3d91ff] disabled:opacity-30 disabled:grayscale text-white rounded-xl font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-all active:scale-95 shadow-lg shadow-[#2979ff]/20 mt-4"
                    >
                      {loading ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <>
                          Request Payout
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </form>
                </>
              )}

              <div className="mt-8 text-center">
                <p className="text-[10px] text-[#4a4a4a] uppercase tracking-[0.2em]">
                  Security protocol: Rs. 500 minimum deposit remains locked
                </p>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
