import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Copy, CheckCircle2, Landmark, ShieldAlert, CreditCard, UploadCloud, Image as ImageIcon, Loader2, Send } from 'lucide-react';
import { db, auth } from '../lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../lib/firestoreUtils';

interface DepositModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const accounts = [
  {
    bank: 'Commercial Bank',
    accountNumber: '8017256922',
    name: 'Y. M. V. I. Bandara',
    color: 'border-blue-500/30 bg-blue-500/5'
  },
  {
    bank: "People's Bank",
    accountNumber: '215-2-001-5-0067722',
    name: 'T. S. S. Henayalage',
    color: 'border-amber-500/30 bg-amber-500/5'
  }
];

export default function DepositModal({ isOpen, onClose }: DepositModalProps) {
  const [activeTab, setActiveTab] = useState<'details' | 'upload'>('details');
  const [copied, setCopied] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [amount, setAmount] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
         alert("File size should be less than 5MB");
         return;
      }
      setSelectedFile(file);
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !selectedFile || !auth.currentUser) return;

    setLoading(true);
    try {
      // In a real app, we'd upload to Firebase Storage, but here we'll store as base64 for simplicity in this demo environment
      // or just record the attempt since we don't have storage configured in the prompt's base
      const reader = new FileReader();
      reader.onloadend = async () => {
        try {
          const base64String = reader.result as string;
          
          await addDoc(collection(db, 'deposits'), {
            userId: auth.currentUser?.uid,
            amount: parseInt(amount),
            receiptImage: base64String, // Note: Large base64 can hit Firestore doc size limits (1MB)
            status: 'pending',
            createdAt: serverTimestamp()
          });

          alert("Deposit request submitted successfully!");
          onClose();
          setActiveTab('details');
          setAmount('');
          setSelectedFile(null);
          setPreviewUrl(null);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'deposits');
        } finally {
          setLoading(false);
        }
      };
      reader.readAsDataURL(selectedFile);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'deposits');
      setLoading(false);
    }
  };

  const warningText = "අවවාදයයි මුදල් තැන්පත් කරන විටදී VTS better හෝ bet කියන වචන Remark තීරුවේ ඇතුළත් කිරීමෙන් වලකින්න. ඔබගේ Phone number එක හො ID number එක පමනක් ඇතුළත් කරන්න";

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[100] cursor-pointer"
          />
          
          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg bg-[#1a1a1a] border border-[#333] rounded-3xl shadow-2xl z-[101] overflow-hidden"
          >
            <div className="p-8">
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                    <Landmark className="w-6 h-6 text-[#2979ff]" />
                    Deposit Funds
                  </h2>
                </div>
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-[#262626] rounded-full transition-colors text-[#8e9299] hover:text-white"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Tabs */}
              <div className="flex p-1 bg-[#262626] rounded-2xl mb-8">
                <button 
                  onClick={() => setActiveTab('details')}
                  className={`flex-1 py-3 px-4 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all ${
                    activeTab === 'details' ? "bg-[#2979ff] text-white shadow-lg" : "text-[#8e9299] hover:text-white"
                  }`}
                >
                  Bank Details
                </button>
                <button 
                  onClick={() => setActiveTab('upload')}
                  className={`flex-1 py-3 px-4 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all ${
                    activeTab === 'upload' ? "bg-[#2979ff] text-white shadow-lg" : "text-[#8e9299] hover:text-white"
                  }`}
                >
                  Upload Receipt
                </button>
              </div>

              {activeTab === 'details' ? (
                <div className="space-y-6">
                  {/* Top Warning */}
                  <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-4 flex items-start gap-4">
                    <ShieldAlert className="w-5 h-5 text-red-500 shrink-0 mt-1" />
                    <p className="text-[12px] text-red-100 leading-relaxed font-medium">
                      {warningText}
                    </p>
                  </div>

                  <div className="space-y-4">
                    {accounts.map((acc) => (
                      <div
                        key={acc.accountNumber}
                        className={`p-6 rounded-2xl border ${acc.color} relative group overflow-hidden`}
                      >
                        <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                          <CreditCard className="w-24 h-24" />
                        </div>
                        
                        <div className="relative z-10">
                          <div className="flex justify-between items-start mb-4">
                            <div>
                              <p className="text-[10px] uppercase tracking-widest text-[#8e9299] font-bold mb-1">Bank</p>
                              <p className="text-xl font-bold text-white">{acc.bank}</p>
                            </div>
                            <button
                              onClick={() => copyToClipboard(acc.accountNumber, acc.accountNumber)}
                              className="p-2 bg-white/5 hover:bg-white/10 rounded-xl transition-all active:scale-90"
                            >
                              {copied === acc.accountNumber ? (
                                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                              ) : (
                                <Copy className="w-5 h-5 text-[#8e9299]" />
                              )}
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <p className="text-[10px] uppercase tracking-widest text-[#8e9299] font-bold mb-1">Account Number</p>
                              <p className="text-lg font-mono font-bold text-[#2979ff] tracking-tight">{acc.accountNumber}</p>
                            </div>
                            <div>
                              <p className="text-[10px] uppercase tracking-widest text-[#8e9299] font-bold mb-1">Holder Name</p>
                              <p className="text-sm font-bold text-white">{acc.name}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button 
                    onClick={() => setActiveTab('upload')}
                    className="w-full py-4 bg-[#2979ff] hover:bg-[#3d91ff] text-white rounded-2xl font-bold uppercase tracking-widest text-xs transition-all active:scale-95 shadow-xl shadow-[#2979ff]/20"
                  >
                    I've Made the Deposit
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-6">
                   <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-[0.2em] font-black text-[#8e9299] ml-1">Deposit Amount (LKR)</label>
                    <input 
                      type="number"
                      required
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="e.g. 1000"
                      className="w-full bg-[#262626] border border-[#333] rounded-2xl px-6 py-4 text-white font-mono placeholder:text-[#4a4a4a] focus:border-[#2979ff] transition-all outline-none"
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-[0.2em] font-black text-[#8e9299] ml-1">Transfer Receipt</label>
                    <div 
                      onClick={() => fileInputRef.current?.click()}
                      className={`relative border-2 border-dashed rounded-3xl p-8 flex flex-col items-center justify-center gap-4 transition-all cursor-pointer ${
                        previewUrl ? "border-[#2979ff] bg-[#2979ff]/5" : "border-[#333] hover:border-[#444] bg-[#262626]"
                      }`}
                    >
                      {previewUrl ? (
                        <div className="w-full aspect-video rounded-xl overflow-hidden relative group">
                          <img src={previewUrl} alt="Receipt Preview" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <p className="text-xs font-bold text-white uppercase tracking-widest">Change Receipt</p>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="w-16 h-16 bg-[#2979ff]/10 rounded-2xl flex items-center justify-center">
                            <UploadCloud className="w-8 h-8 text-[#2979ff]" />
                          </div>
                          <div className="text-center">
                            <p className="text-sm font-bold text-white">Select Receipt Image</p>
                            <p className="text-[10px] text-[#8e9299] uppercase tracking-widest mt-1">JPG, PNG up to 5MB</p>
                          </div>
                        </>
                      )}
                      <input 
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileSelect}
                        accept="image/*"
                        className="hidden"
                      />
                    </div>
                  </div>

                  <button 
                    disabled={loading || !amount || !selectedFile}
                    className="w-full py-4 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-20 disabled:cursor-not-allowed text-white rounded-2xl font-bold uppercase tracking-widest text-xs transition-all active:scale-95 shadow-xl shadow-emerald-500/20 flex items-center justify-center gap-3"
                  >
                    {loading ? (
                       <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Submitting...
                       </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        Submit Request
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
