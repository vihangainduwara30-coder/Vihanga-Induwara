import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Mail, Lock, User as UserIcon, Phone, Calendar, BadgeCheck, ArrowRight, Loader2 } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreUtils';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: any) => void;
}

type AuthMode = 'login' | 'register';

export default function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('register');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    dob: '',
    nic: '',
    phone: '',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setError(null);
  };

  const calculateAge = (dob: string) => {
    const today = new Date();
    const birthDate = new Date(dob);
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (mode === 'register') {
        if (!formData.dob) throw new Error("Date of birth is required");
        const age = calculateAge(formData.dob);
        if (age < 18) throw new Error("You must be at least 18 years old to register.");
        if (!formData.nic) throw new Error("ID Number (NIC) is required");
        if (!formData.phone) throw new Error("Phone number is required");

        const userCredential = await createUserWithEmailAndPassword(auth, formData.email, formData.password);
        const user = userCredential.user;

        const userData = {
          email: formData.email,
          dob: formData.dob,
          nic: formData.nic,
          phone: formData.phone,
          balance: 500, 
          demoBalance: 500,
          freePlays: 5,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        const userRef = doc(db, 'users', user.uid);
        try {
          await setDoc(userRef, userData);
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
        }

        onSuccess({ uid: user.uid, ...userData, balance: 500 });
        onClose();
      } else {
        const userCredential = await signInWithEmailAndPassword(auth, formData.email, formData.password);
        const user = userCredential.user;
        
        const userRef = doc(db, 'users', user.uid);
        let userSnap;
        try {
          userSnap = await getDoc(userRef);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        }

        if (userSnap?.exists()) {
          onSuccess({ uid: user.uid, ...userSnap.data() });
        } else {
          throw new Error("User record not found in database.");
        }
        onClose();
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message);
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
            className="fixed inset-0 bg-black/90 backdrop-blur-md z-[150] cursor-pointer"
          />
          
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-[#161616] border border-[#262626] rounded-[2rem] shadow-2xl z-[151] overflow-hidden"
          >
            <div className="p-8">
              <div className="flex justify-between items-center mb-8">
                <div>
                  <h2 className="text-2xl font-bold text-white tracking-tight">
                    {mode === 'register' ? 'Create Account' : 'Welcome Back'}
                  </h2>
                  <p className="text-xs text-[#8e9299] uppercase tracking-widest mt-1 font-bold">
                    {mode === 'register' ? 'Join VTS Better SL' : 'Sign in to your wallet'}
                  </p>
                </div>
                <button onClick={onClose} className="p-2 hover:bg-[#262626] rounded-full transition-colors text-[#4a4a4a] hover:text-white">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="flex p-1 bg-[#1e1e1e] rounded-2xl mb-8 border border-[#262626]">
                <button 
                  onClick={() => setMode('login')}
                  className={cn(
                    "flex-1 py-3 px-4 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2",
                    mode === 'login' ? "bg-[#2979ff] text-white shadow-lg" : "text-[#8e9299] hover:text-white"
                  )}
                >
                  Login
                </button>
                <button 
                  onClick={() => setMode('register')}
                  className={cn(
                    "flex-1 py-3 px-4 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all flex items-center justify-center gap-2",
                    mode === 'register' ? "bg-[#2979ff] text-white shadow-lg" : "text-[#8e9299] hover:text-white"
                  )}
                >
                  Register
                </button>
              </div>

              {error && (
                <motion.div 
                  initial={{ opacity: 0, x: -10 }} 
                  animate={{ opacity: 1, x: 0 }}
                  className="bg-red-500/10 border border-red-500/20 text-red-500 text-xs p-3 rounded-xl mb-6 font-medium"
                >
                  {error}
                </motion.div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-widest text-[#4a4a4a] font-bold ml-1">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4a4a4a]" />
                    <input
                      type="email"
                      name="email"
                      required
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="name@example.com"
                      className="w-full bg-[#1e1e1e] border border-[#262626] rounded-xl py-3 pl-12 pr-4 text-sm focus:outline-none focus:border-[#2979ff] transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] uppercase tracking-widest text-[#4a4a4a] font-bold ml-1">Secure Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4a4a4a]" />
                    <input
                      type="password"
                      name="password"
                      required
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="••••••••"
                      className="w-full bg-[#1e1e1e] border border-[#262626] rounded-xl py-3 pl-12 pr-4 text-sm focus:outline-none focus:border-[#2979ff] transition-colors"
                    />
                  </div>
                </div>

                {mode === 'register' && (
                  <>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-[10px] uppercase tracking-widest text-[#4a4a4a] font-bold ml-1">Date of Birth</label>
                        <div className="relative">
                          <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4a4a4a]" />
                          <input
                            type="date"
                            name="dob"
                            required
                            value={formData.dob}
                            onChange={handleChange}
                            className="w-full bg-[#1e1e1e] border border-[#262626] rounded-xl py-3 pl-12 pr-4 text-sm focus:outline-none focus:border-[#2979ff] transition-colors"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[10px] uppercase tracking-widest text-[#4a4a4a] font-bold ml-1">ID Number (NIC)</label>
                        <div className="relative">
                          <BadgeCheck className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4a4a4a]" />
                          <input
                            type="text"
                            name="nic"
                            required
                            value={formData.nic}
                            onChange={handleChange}
                            placeholder="e.g. 199912345678"
                            className="w-full bg-[#1e1e1e] border border-[#262626] rounded-xl py-3 pl-12 pr-4 text-sm focus:outline-none focus:border-[#2979ff] transition-colors"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-[10px] uppercase tracking-widest text-[#4a4a4a] font-bold ml-1">Phone Number</label>
                      <div className="relative">
                        <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4a4a4a]" />
                        <input
                          type="tel"
                          name="phone"
                          required
                          value={formData.phone}
                          onChange={handleChange}
                          placeholder="e.g. 077 123 4567"
                          className="w-full bg-[#1e1e1e] border border-[#262626] rounded-xl py-3 pl-12 pr-4 text-sm focus:outline-none focus:border-[#2979ff] transition-colors"
                        />
                      </div>
                    </div>

                    <div className="p-4 bg-[#2979ff]/5 border border-[#2979ff]/10 rounded-2xl flex items-start gap-4">
                      <div className="p-2 bg-[#2979ff]/10 rounded-lg">
                        <UserIcon className="w-4 h-4 text-[#2979ff]" />
                      </div>
                      <p className="text-[11px] text-[#8e9299] leading-relaxed">
                        By registering, you confirm you are <span className="text-[#2979ff] font-bold">18+ years</span> old and agree to our betting terms of service.
                      </p>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 bg-[#2979ff] hover:bg-[#3d91ff] disabled:opacity-50 text-white rounded-xl font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-2 transition-all active:scale-95 shadow-lg shadow-[#2979ff]/20 mt-4"
                >
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      {mode === 'register' ? 'Complete Registration' : 'Secure Login'}
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>

              <div className="mt-8 pt-8 border-t border-[#262626] text-center">
                <p className="text-xs text-[#4a4a4a] font-bold uppercase tracking-widest">
                  {mode === 'register' ? 'Already have an account?' : "Don't have an account yet?"}
                </p>
                <button
                  onClick={() => setMode(mode === 'register' ? 'login' : 'register')}
                  className="mt-2 text-[#2979ff] hover:text-[#3d91ff] font-bold text-sm underline underline-offset-4 decoration-2"
                >
                  {mode === 'register' ? 'Switch to Login' : 'Register Now (18+)'}
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
