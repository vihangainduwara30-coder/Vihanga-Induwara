import React, { useEffect, useRef, useState, useCallback } from 'react';
import Matter from 'matter-js';
import { motion } from 'motion/react';
import confetti from 'canvas-confetti';
import { Howl } from 'howler';
import { Wallet, Target, Trophy, RotateCcw, Play, Coins, Info, UserCircle, LogOut, ArrowDownToLine, History, Settings, Bot, TrendingUp, BarChart2, Sparkles } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, onSnapshot, updateDoc, getDoc, serverTimestamp, increment, addDoc, collection, Timestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreUtils';
import DepositModal from './DepositModal';
import AuthModal from './AuthModal';
import WithdrawModal from './WithdrawModal';
import GameHistoryModal from './GameHistoryModal';
import AIChatModal from './AIChatModal';
import LeaderboardModal from './LeaderboardModal';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const BOARD_SIZE = 600;
const POCKET_RADIUS = 35;
const COIN_RADIUS = 15;
const STRIKER_RADIUS = 20;
const FRICTION = 0.02;
const RESTITUTION = 0.8;

enum CoinType {
  WHITE = 'white',
  BLACK = 'black',
  QUEEN = 'queen',
  STRIKER = 'striker'
}

interface User {
  email: string;
  balance: number;
  demoBalance: number;
  freePlays: number;
}

interface Coin {
  body: Matter.Body;
  type: CoinType;
}

export default function CarromBoard() {
  const containerRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Matter.Engine | null>(null);
  const coinsRef = useRef<Coin[]>([]);
  const strikerRef = useRef<Matter.Body | null>(null);
  const particlesRef = useRef<any[]>([]);
  const shockwavesRef = useRef<any[]>([]);
  const trailRef = useRef<{x: number, y: number}[]>([]);
  const shakeRef = useRef(0);
  
  const [gameState, setGameState] = useState<'idle' | 'aiming' | 'shooting' | 'gameOver' | 'setup'>('idle');
  const [gameMode, setGameMode] = useState<'solo' | 'local2p'>('solo');
  const [playerTurn, setPlayerTurn] = useState<1 | 2>(1);
  const [p2Score, setP2Score] = useState({ white: 0, black: 0, queen: 0, total: 0 });
  const [user, setUser] = useState<any | null>(null);
  const [currentBet, setCurrentBet] = useState<number>(0);
  const [score, setScore] = useState({ white: 0, black: 0, queen: 0, total: 0 });
  const [power, setPower] = useState(0);
  const [strikerPos, setStrikerPos] = useState(300); 
  const [boardScale, setBoardScale] = useState(1);
  const [message, setMessage] = useState("VTS Better Stake Engine Ready");
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [isGameHistoryOpen, setIsGameHistoryOpen] = useState(false);
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isAIChatOpen, setIsAIChatOpen] = useState(false);
  
  // Settings
  const [trailColor, setTrailColor] = useState('#2979ff');
  const [trailOpacity, setTrailOpacity] = useState(0.4);
  const [isSoundEnabled, setIsSoundEnabled] = useState(true);
  const [boardTheme, setBoardTheme] = useState<'classic' | 'modern' | 'minimal'>('modern');

  const [isFreePlayActive, setIsFreePlayActive] = useState(false);
  const [accountType, setAccountType] = useState<'real' | 'demo'>('real');

  const hitSound = useRef(new Howl({ src: ['https://cdn.freesound.org/previews/202/202611_3593457-lq.mp3'], volume: 0.5 }));
  const pocketSound = useRef(new Howl({ src: ['https://cdn.freesound.org/previews/270/270312_5123851-lq.mp3'], volume: 0.7 }));
  const winSound = useRef(new Howl({ src: ['https://cdn.freesound.org/previews/270/270333_5123851-lq.mp3'], volume: 0.6 }));
  const loseSound = useRef(new Howl({ src: ['https://cdn.freesound.org/previews/415/415209_5121236-lq.mp3'], volume: 0.6 }));

  const playSound = (sound: React.MutableRefObject<Howl>) => {
    if (isSoundEnabled) sound.current.play();
  };

  const MIN_BALANCE = 100;

  // Auth & Sync
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        // Subscribe to user doc
        const userDocRef = doc(db, 'users', firebaseUser.uid);
        const unsubscribeUser = onSnapshot(userDocRef, (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            setUser({ 
              email: firebaseUser.email!, 
              balance: data.balance,
              demoBalance: data.demoBalance || 0,
              freePlays: data.freePlays || 0
            });
          }
        }, (err) => handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`));
        
        return () => unsubscribeUser();
      } else {
        setUser(null);
        setIsAuthModalOpen(true);
      }
    });

    return () => unsubscribeAuth();
  }, []);

  const placeBet = async (amount: number) => {
    if (gameState !== 'idle' || !user || !auth.currentUser) return;
    
    const isFree = user.freePlays > 0;
    setIsFreePlayActive(isFree);

    if (amount > 0) {
      if (!isFree) {
          if (accountType === 'real') {
              if (user.balance - amount < MIN_BALANCE) {
                  setMessage(`Minimum balance of Rs. ${MIN_BALANCE} must be maintained!`);
                  return;
              }
          } else {
              if (user.demoBalance < amount) {
                  setMessage("Insufficient demo balance!");
                  return;
              }
          }
      }
    }

    try {
      if (amount > 0) {
        const userRef = doc(db, 'users', auth.currentUser.uid);
        if (isFree) {
          await updateDoc(userRef, {
            freePlays: increment(-1),
            updatedAt: serverTimestamp()
          });
          setMessage("FREE PLAY ACTIVATED! Good luck.");
        } else {
          await updateDoc(userRef, {
            [accountType === 'real' ? 'balance' : 'demoBalance']: increment(-amount),
            updatedAt: serverTimestamp()
          });
          setMessage(`${accountType.toUpperCase()} Match started with ${amount} credits!`);
        }
      } else {
        setMessage("Solo Practice started.");
      }
      
      setCurrentBet(amount);
      setGameState('aiming');
      initGame();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
    }
  };

  // Responsive Scaling
  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current) {
        const containerWidth = containerRef.current.clientWidth;
        const scale = Math.min(1, (containerWidth - 32) / BOARD_SIZE);
        setBoardScale(scale);
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Update striker position in engine when state changes
  useEffect(() => {
    if (strikerRef.current && gameState === 'aiming') {
      const yPos = playerTurn === 1 ? BOARD_SIZE - 100 : 100;
      Matter.Body.setPosition(strikerRef.current, { 
        x: Math.max(80, Math.min(BOARD_SIZE - 80, strikerPos)), 
        y: yPos 
      });
    }
  }, [strikerPos, gameState, playerTurn]);

  const initGame = () => {
    if (!canvasRef.current) return;

    // Reset everything
    setScore({ white: 0, black: 0, queen: 0, total: 0 });
    setP2Score({ white: 0, black: 0, queen: 0, total: 0 });
    setPlayerTurn(1);
    if (engineRef.current) {
      Matter.Engine.clear(engineRef.current);
      Matter.World.clear(engineRef.current.world, false);
    }
    particlesRef.current = [];
    shockwavesRef.current = [];
    trailRef.current = [];
    shakeRef.current = 0;
    if (boardRef.current) boardRef.current.style.transform = 'translate(0, 0)';

    const engine = Matter.Engine.create();
    engine.gravity.y = 0;
    engineRef.current = engine;

    const render = Matter.Render.create({
      canvas: canvasRef.current,
      engine: engine,
      options: {
        width: BOARD_SIZE,
        height: BOARD_SIZE,
        wireframes: false,
        background: 'transparent'
      }
    });

    // Walls
    const wallOptions = { isStatic: true, restitution: RESTITUTION, friction: 0, render: { fillStyle: '#262626' } };
    const walls = [
      Matter.Bodies.rectangle(BOARD_SIZE / 2, -10, BOARD_SIZE, 20, wallOptions),
      Matter.Bodies.rectangle(BOARD_SIZE / 2, BOARD_SIZE + 10, BOARD_SIZE, 20, wallOptions),
      Matter.Bodies.rectangle(-10, BOARD_SIZE / 2, 20, BOARD_SIZE, wallOptions),
      Matter.Bodies.rectangle(BOARD_SIZE + 10, BOARD_SIZE / 2, 20, BOARD_SIZE, wallOptions)
    ];

    Matter.World.add(engine.world, walls);

    // Initial Coins Setup
    const coins: Coin[] = [];
    const centerX = BOARD_SIZE / 2;
    const centerY = BOARD_SIZE / 2;

    // Queen
    const queen = Matter.Bodies.circle(centerX, centerY, COIN_RADIUS, {
      restitution: RESTITUTION,
      friction: FRICTION,
      frictionAir: FRICTION,
      render: { fillStyle: '#ff1744' }
    });
    coins.push({ body: queen, type: CoinType.QUEEN });

    // Inner Circle (6 coins)
    for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3;
        const x = centerX + Math.cos(angle) * (COIN_RADIUS * 2.2);
        const y = centerY + Math.sin(angle) * (COIN_RADIUS * 2.2);
        const type = i % 2 === 0 ? CoinType.WHITE : CoinType.BLACK;
        const body = Matter.Bodies.circle(x, y, COIN_RADIUS, {
            restitution: RESTITUTION,
            friction: FRICTION,
            frictionAir: FRICTION,
            render: { fillStyle: type === CoinType.WHITE ? '#fafafa' : '#212121' }
        });
        coins.push({ body, type });
    }

    // Outer Circle (12 coins)
    for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6;
        const x = centerX + Math.cos(angle) * (COIN_RADIUS * 4.4);
        const y = centerY + Math.sin(angle) * (COIN_RADIUS * 4.4);
        const type = i % 3 === 0 ? CoinType.WHITE : CoinType.BLACK;
        const body = Matter.Bodies.circle(x, y, COIN_RADIUS, {
            restitution: RESTITUTION,
            friction: FRICTION,
            frictionAir: FRICTION,
            render: { fillStyle: type === CoinType.WHITE ? '#fafafa' : '#212121' }
        });
        coins.push({ body, type });
    }

    coinsRef.current = coins;
    Matter.World.add(engine.world, coins.map(c => c.body));

    // Striker
    const striker = Matter.Bodies.circle(strikerPos, BOARD_SIZE - 100, STRIKER_RADIUS, {
        restitution: RESTITUTION,
        friction: FRICTION,
        frictionAir: FRICTION,
        render: { fillStyle: '#2979ff' }
    });
    strikerRef.current = striker;
    Matter.World.add(engine.world, striker);

    Matter.Runner.run(engine);
    Matter.Render.run(render);

    // Collision Visual Effects
    Matter.Events.on(engine, 'collisionStart', (event) => {
        event.pairs.forEach((pair) => {
            const bodyA = pair.bodyA;
            const bodyB = pair.bodyB;
            
            // Calculate impact intensity
            const velocityA = bodyA.velocity;
            const velocityB = bodyB.velocity;
            const relativeVelocity = {
                x: velocityA.x - velocityB.x,
                y: velocityA.y - velocityB.y
            };
            const intensity = Math.sqrt(relativeVelocity.x ** 2 + relativeVelocity.y ** 2);

            if (intensity > 2) {
                // Play hit sound
                playSound(hitSound);
                
                // Screen Shake
                shakeRef.current = Math.min(shakeRef.current + intensity * 0.5, 10);

                const contactPoint = pair.collision.supports[0]?.contact?.vertex || bodyA.position;
                
                // Shockwave on high impact
                if (intensity > 12) {
                    shockwavesRef.current.push({
                        x: contactPoint.x,
                        y: contactPoint.y,
                        radius: 0,
                        maxRadius: intensity * 3,
                        life: 1.0,
                        decay: 0.04
                    });
                }

                // Spawn Particles
                for (let i = 0; i < intensity * 2; i++) {
                    const angle = Math.random() * Math.PI * 2;
                    const speed = Math.random() * intensity * 0.5;
                    particlesRef.current.push({
                        x: contactPoint.x,
                        y: contactPoint.y,
                        vx: Math.cos(angle) * speed,
                        vy: Math.sin(angle) * speed,
                        life: 1.0,
                        decay: 0.02 + Math.random() * 0.05,
                        color: intensity > 10 ? '#ffeb3b' : '#ffffff'
                    });
                }
            }
        });
    });

    // Custom Animation Loop for Visuals
    const ctx = canvasRef.current.getContext('2d');
    Matter.Events.on(render, 'afterRender', () => {
        if (!ctx) return;

        // Manage Shake Decay
        if (shakeRef.current > 0) {
            shakeRef.current *= 0.9;
            if (shakeRef.current < 0.1) {
                shakeRef.current = 0;
                if (boardRef.current) boardRef.current.style.transform = 'translate(0, 0)';
            } else if (boardRef.current) {
                const sx = (Math.random() - 0.5) * shakeRef.current;
                const sy = (Math.random() - 0.5) * shakeRef.current;
                boardRef.current.style.transform = `translate(${sx}px, ${sy}px)`;
            }
        }

        // Draw Trails
        if (striker) {
            const speed = striker.speed;
            if (speed > 1) {
                trailRef.current.unshift({ x: striker.position.x, y: striker.position.y });
                if (trailRef.current.length > 10) trailRef.current.pop();
            } else {
                if (trailRef.current.length > 0) trailRef.current.pop();
            }

            if (trailRef.current.length > 1) {
                ctx.beginPath();
                ctx.moveTo(trailRef.current[0].x, trailRef.current[0].y);
                for (let i = 1; i < trailRef.current.length; i++) {
                    const alpha = (1 - i / trailRef.current.length) * trailOpacity;
                    const r = parseInt(trailColor.slice(1, 3), 16);
                    const g = parseInt(trailColor.slice(3, 5), 16);
                    const b = parseInt(trailColor.slice(5, 7), 16);
                    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
                    ctx.lineWidth = STRIKER_RADIUS * (1 - i / trailRef.current.length);
                    ctx.lineTo(trailRef.current[i].x, trailRef.current[i].y);
                }
                ctx.stroke();
            }

            // Squash and Stretch: Redraw striker with velocity stretching
            if (speed > 0.5) {
                const angle = Math.atan2(striker.velocity.y, striker.velocity.x);
                const stretch = Math.min(speed / 10, 0.8);
                
                ctx.save();
                ctx.translate(striker.position.x, striker.position.y);
                ctx.rotate(angle);
                
                // Draw glow/blur behind
                ctx.beginPath();
                ctx.ellipse(0, 0, STRIKER_RADIUS * (1 + stretch), STRIKER_RADIUS * (1 - stretch * 0.5), 0, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(speed / 15, 0.3)})`;
                ctx.fill();
                
                // Redraw actual striker with stretch
                ctx.beginPath();
                ctx.ellipse(0, 0, STRIKER_RADIUS * (1 + stretch), STRIKER_RADIUS * (1 - stretch * 0.5), 0, 0, Math.PI * 2);
                ctx.fillStyle = 'white';
                ctx.strokeStyle = '#2979ff';
                ctx.lineWidth = 4;
                ctx.fill();
                ctx.stroke();
                
                ctx.restore();
            }
        }

        // Draw Shockwaves
        shockwavesRef.current = shockwavesRef.current.filter(sw => {
            sw.radius += (sw.maxRadius - sw.radius) * 0.2;
            sw.life -= sw.decay;

            if (sw.life > 0) {
                ctx.beginPath();
                ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(255, 255, 255, ${sw.life * 0.5})`;
                ctx.lineWidth = 2 * sw.life;
                ctx.stroke();
                return true;
            }
            return false;
        });

        // Draw Particles
        particlesRef.current = particlesRef.current.filter(p => {
            p.x += p.vx;
            p.y += p.vy;
            p.life -= p.decay;
            
            if (p.life > 0) {
                ctx.beginPath();
                ctx.arc(p.x, p.y, 1.5 * p.life, 0, Math.PI * 2);
                ctx.fillStyle = p.color === '#ffeb3b' 
                    ? `rgba(255, 235, 59, ${p.life})` 
                    : `rgba(255, 255, 255, ${p.life})`;
                ctx.fill();
                return true;
            }
            return false;
        });
    });

    // Collision Check for Scored Coins
    Matter.Events.on(engine, 'afterUpdate', () => {
        const pockets = [
            { x: 0, y: 0 },
            { x: BOARD_SIZE, y: 0 },
            { x: 0, y: BOARD_SIZE },
            { x: BOARD_SIZE, y: BOARD_SIZE }
        ];

        coinsRef.current = coinsRef.current.filter(coin => {
            let isPockted = false;
            pockets.forEach(pocket => {
                const dx = coin.body.position.x - pocket.x;
                const dy = coin.body.position.y - pocket.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < POCKET_RADIUS + COIN_RADIUS) {
                    Matter.World.remove(engine.world, coin.body);
                    handleScore(coin.type);
                    playSound(pocketSound);
                    isPockted = true;
                }
            });
            return !isPockted;
        });

        // Reset game if all coins pockted
        if (coinsRef.current.length === 0 && gameState !== 'gameOver') {
            endGame(true);
        }

        // Check if all pieces stopped moving
        const moving = engine.world.bodies.some(b => b.speed > 0.1);
        if (!moving && gameState === 'shooting') {
            setGameState('aiming');
            // Reposition striker for next player
            if (gameMode === 'local2p') {
              setPlayerTurn(prev => prev === 1 ? 2 : 1);
            }
            const yPos = (gameMode === 'local2p' && playerTurn === 1) ? 100 : BOARD_SIZE - 100; // Inverse next pos
            Matter.Body.setPosition(striker, { x: centerX, y: yPos });
            Matter.Body.setVelocity(striker, { x: 0, y: 0 });
        }
    });
  };

  const handleScore = (type: CoinType) => {
    const updater = (prev: { white: number, black: number, queen: number, total: number }) => {
        const next = { ...prev };
        if (type === CoinType.WHITE) next.white += 20;
        if (type === CoinType.BLACK) next.black += 10;
        if (type === CoinType.QUEEN) next.queen += 50;
        next.total = next.white + next.black + next.queen;
        return next;
    };

    if (playerTurn === 1) {
      setScore(prev => updater(prev));
    } else {
      setP2Score(prev => updater(prev));
    }
  };

  const handleShoot = () => {
    if (gameState !== 'aiming' || !strikerRef.current) return;
    
    const force = power / 2;
    Matter.Body.applyForce(strikerRef.current, strikerRef.current.position, {
        x: 0,
        y: -force * 0.005
    });
    setGameState('shooting');
    setPower(0);
  };

  const endGame = async (won: boolean) => {
    setGameState('gameOver');
    const SERVICE_CHARGE = 20;
    const totalPool = currentBet * 2;
    const reward = Math.max(0, totalPool - SERVICE_CHARGE);

    if (won) {
      playSound(winSound);
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#2979ff', '#00e676', '#ffffff', '#ffeb3b']
      });
      shakeRef.current = 15;
    } else {
      playSound(loseSound);
      shakeRef.current = 20;
    }

    if (auth.currentUser) {
        // Save game record
        try {
          await addDoc(collection(db, 'games'), {
            userId: auth.currentUser.uid,
            betAmount: currentBet,
            score: { 
              white: score.white, 
              black: score.black, 
              queen: score.queen 
            },
            status: 'completed',
            outcome: won ? reward : 0,
            accountType,
            isFreePlay: isFreePlayActive,
            createdAt: serverTimestamp()
          });
        } catch (err) {
          console.error("Failed to save game record", err);
        }

        try {
          const userRef = doc(db, 'users', auth.currentUser.uid);

          const targetField = (isFreePlayActive || accountType === 'demo') ? 'demoBalance' : 'balance';
          const updateData: any = {
            updatedAt: serverTimestamp()
          };

          if (won) {
            updateData[targetField] = increment(reward);
            updateData.totalPoints = increment(Math.floor(reward / 10));
          }

          await updateDoc(userRef, updateData);

          // Update Leaderboard
          const leaderboardRef = doc(db, 'leaderboard', auth.currentUser.uid);
          await setDoc(leaderboardRef, {
            totalPoints: increment(won ? Math.floor(reward / 10) : 0),
            updatedAt: serverTimestamp()
          }, { merge: true });

          if (won) {
            const winMessage = isFreePlayActive 
            ? `FREE PLAY WIN! Demo added: ${reward}` 
            : `${accountType.toUpperCase()} WIN! Credits added: ${reward}`;
            
             setMessage(`${winMessage} (after service charge)`);
          } else {
             setMessage("Game Over. Better luck next time!");
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
        }
    }
    setIsFreePlayActive(false);
  };

  const depositMoney = async () => {
    if (!auth.currentUser) return;
    try {
      const userRef = doc(db, 'users', auth.currentUser.uid);
      await updateDoc(userRef, {
        balance: increment(500),
        updatedAt: serverTimestamp()
      });
      setMessage("Account topped up with ₨ 500!");
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${auth.currentUser.uid}`);
    }
  };

  const handleTouchMove = (e: React.TouchEvent | React.MouseEvent) => {
    if (gameState !== 'aiming' || !canvasRef.current) return;
    
    const rect = canvasRef.current.getBoundingClientRect();
    const x = ('touches' in e) ? e.touches[0].clientX : (e as React.MouseEvent).clientX;
    const relativeX = (x - rect.left) / boardScale;
    setStrikerPos(relativeX);
  };

  return (
    <div ref={containerRef} className="min-h-screen bg-[#121212] text-[#e0e0e0] flex flex-col items-center p-4 font-sans selection:bg-[#2979ff]/30">
      {/* Header */}
      <header className="w-full max-w-6xl flex flex-col md:flex-row justify-between items-center mb-8 border-b border-[#262626] pb-4 gap-4">
        <div className="flex items-center gap-2 group cursor-default">
            <div className="p-2 bg-[#2979ff]/10 rounded-lg group-hover:bg-[#2979ff]/20 transition-colors">
                <Target className="w-6 h-6 text-[#2979ff]" />
            </div>
            <div>
                <h1 className="text-2xl font-bold tracking-tight">VTS BETTER</h1>
                <p className="text-[10px] text-[#4a4a4a] tracking-widest uppercase font-bold">Premium Stake Engine</p>
            </div>
        </div>

        <div className="flex items-center flex-wrap justify-center gap-4">
            {user ? (
              <div className="flex items-center gap-3">
                <div className="hidden sm:flex flex-col items-end">
                  <span className="text-[10px] text-[#4a4a4a] font-bold uppercase tracking-widest">Active Player</span>
                  <span className="text-xs font-bold text-[#8e9299]">{user.email.split('@')[0]}</span>
                </div>
                <div className="group relative">
                  <div className="p-2 bg-[#262626] rounded-full border border-[#333]">
                    <UserCircle className="w-5 h-5 text-[#8e9299]" />
                  </div>
                  <button 
                    onClick={() => signOut(auth)}
                    className="absolute top-full right-0 mt-2 bg-[#1a1a1a] border border-[#262626] p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-2 text-[10px] text-red-500 hover:bg-red-500/10 whitespace-nowrap"
                  >
                    <LogOut className="w-3 h-3" />
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <button 
                onClick={() => setIsAuthModalOpen(true)}
                className="flex items-center gap-2 bg-[#2979ff] hover:bg-[#3d91ff] text-white px-5 py-2 rounded-full transition-all text-xs font-bold uppercase tracking-widest active:scale-95 shadow-lg shadow-[#2979ff]/20"
              >
                Sign In
              </button>
            )}
            <button 
                onClick={() => setIsGameHistoryOpen(true)}
                disabled={!user}
                className="flex items-center gap-2 bg-[#262626] hover:bg-[#333] text-[#8e9299] px-4 py-2 rounded-full border border-[#333] transition-all text-xs font-bold uppercase tracking-widest active:scale-95 disabled:opacity-20"
            >
                <History className="w-4 h-4" />
                <span className="hidden sm:inline">History</span>
            </button>
            <button 
                onClick={() => setIsLeaderboardOpen(true)}
                className="flex items-center gap-2 bg-[#262626] hover:bg-[#333] text-amber-400 px-4 py-2 rounded-full border border-[#333] transition-all text-xs font-bold uppercase tracking-widest active:scale-95"
            >
                <BarChart2 className="w-4 h-4" />
                <span className="hidden sm:inline">Ranks</span>
            </button>
            <button 
                onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                className={cn(
                  "flex items-center justify-center min-w-[40px] w-10 h-10 rounded-full border transition-all active:scale-95",
                  isSettingsOpen 
                    ? "bg-[#2979ff]/20 border-[#2979ff]/40 text-[#2979ff]" 
                    : "bg-[#262626] border-[#333] text-[#8e9299] hover:bg-[#333]"
                )}
            >
                <Settings className={cn("w-4 h-4", isSettingsOpen && "animate-spin-slow")} />
            </button>
            <button 
                onClick={() => setIsDepositModalOpen(true)}
                className="flex items-center gap-2 bg-[#2979ff]/10 hover:bg-[#2979ff]/20 text-[#2979ff] px-4 py-2 rounded-full border border-[#2979ff]/30 transition-all text-xs font-bold uppercase tracking-widest active:scale-95"
            >
                <Coins className="w-4 h-4" />
                <span className="hidden sm:inline">Deposit</span>
            </button>
            <button 
                onClick={() => setIsWithdrawModalOpen(true)}
                disabled={!user}
                className="flex items-center gap-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 px-4 py-2 rounded-full border border-emerald-500/30 transition-all text-xs font-bold uppercase tracking-widest active:scale-95 disabled:opacity-20"
            >
                <ArrowDownToLine className="w-4 h-4" />
                <span className="hidden sm:inline">Withdraw</span>
            </button>
            <div className="flex items-center gap-2 px-4 py-2 bg-[#262626] rounded-full">
                <Trophy className="w-4 h-4 text-amber-400 font-bold" />
                <span className="font-bold text-amber-400 tabular-nums text-xs">{score.total} PTS</span>
            </div>
        </div>
      </header>

      {/* Account Switcher Tabs */}
      <div className="flex p-1 bg-[#1a1a1a] border border-[#262626] rounded-2xl mb-8 w-full max-w-sm shadow-xl shadow-black/20">
          <button 
              onClick={() => setAccountType('real')}
              className={cn(
              "flex-1 py-3 px-6 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all",
              accountType === 'real' 
                  ? "bg-[#2979ff] text-white shadow-lg" 
                  : "text-[#4a4a4a] hover:bg-[#262626]"
              )}
          >
              Real
          </button>
          <button 
              onClick={() => setAccountType('demo')}
              className={cn(
              "flex-1 py-3 px-6 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all",
              accountType === 'demo' 
                  ? "bg-[#2979ff] text-white shadow-lg" 
                  : "text-[#4a4a4a] hover:bg-[#262626]"
              )}
          >
              Demo
          </button>
      </div>

      {/* Main Game Area */}
      <main className="relative flex flex-col lg:flex-row gap-8 items-center lg:items-start w-full max-w-6xl justify-center">
        {/* Match Lobby / Setup */}
        <div className="w-full lg:w-80 flex flex-col gap-4">
            <div className="bg-[#1a1a1a] border border-[#262626] rounded-2xl p-8 overflow-hidden relative group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-[#2979ff]/5 rounded-full -translate-y-16 translate-x-16 blur-2xl" />
                
                <h3 className="text-xs font-black uppercase tracking-[0.2em] text-[#8e9299] mb-6 flex items-center gap-2">
                   <Target className="w-4 h-4 text-[#2979ff]" />
                   Match Setup
                </h3>

                <div className="space-y-6">
                   <div>
                      <p className="text-[10px] text-[#4a4a4a] font-bold uppercase tracking-widest mb-3">Select Mode</p>
                      <div className="grid grid-cols-2 gap-2">
                         <button 
                            onClick={() => setGameMode('solo')}
                            className={cn(
                              "py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest border transition-all",
                              gameMode === 'solo' ? "bg-[#2979ff] text-white border-white/10" : "bg-[#262626] text-[#8e9299] border-transparent"
                            )}
                         >
                            Practice
                         </button>
                         <button 
                            onClick={() => setGameMode('local2p')}
                            className={cn(
                              "py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest border transition-all",
                              gameMode === 'local2p' ? "bg-emerald-500 text-white border-white/10" : "bg-[#262626] text-[#8e9299] border-transparent"
                            )}
                         >
                            2 Players
                         </button>
                      </div>
                   </div>

                   <div>
                      <p className="text-[10px] text-[#4a4a4a] font-bold uppercase tracking-widest mb-3">Entrance Stake (LKR)</p>
                      <div className="grid grid-cols-2 gap-2">
                         {[0, 100, 500, 1000].map(amt => (
                           <button 
                              key={amt}
                              onClick={() => setCurrentBet(amt)}
                              className={cn(
                                "py-3 rounded-xl font-mono text-xs border transition-all",
                                currentBet === amt ? "border-emerald-500 text-emerald-400 bg-emerald-500/5 shadow-lg shadow-emerald-500/5" : "bg-[#262626] text-[#4a4a4a] border-transparent"
                              )}
                           >
                              {amt === 0 ? 'FREE' : `₨ ${amt}`}
                           </button>
                         ))}
                      </div>
                   </div>

                   <button 
                      onClick={() => placeBet(currentBet)}
                      disabled={gameState !== 'idle' || !user}
                      className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#2979ff] to-[#3d91ff] text-white text-xs font-black uppercase tracking-[0.2em] shadow-xl shadow-[#2979ff]/10 hover:shadow-[#2979ff]/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-20"
                   >
                      Commence Match
                   </button>
                </div>
            </div>

            <div className="bg-[#1a1a1a]/50 border border-[#262626] rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                   <p className="text-[10px] text-[#4a4a4a] font-bold uppercase tracking-widest">Stake Multiplier</p>
                   <p className="text-xs font-mono text-white">x2.0</p>
                </div>
                <div className="flex items-center justify-between mb-4">
                   <p className="text-[10px] text-[#4a4a4a] font-bold uppercase tracking-widest">Service Charge</p>
                   <p className="text-xs font-mono text-[#8e9299]">10%</p>
                </div>
                <p className="text-[9px] text-[#4a4a4a] italic leading-relaxed text-center">
                   Results are calculated automatically based on coin values pockted. 
                </p>
            </div>
        </div>

        {/* Board */}
        <div className="flex flex-col items-center gap-6 w-full max-w-[600px] relative">
           {/* Turn Indicator */}
           {gameState === 'aiming' && gameMode === 'local2p' && (
             <motion.div 
               initial={{ opacity: 0, y: -20 }}
               animate={{ opacity: 1, y: 0 }}
               className={cn(
                 "absolute -top-12 left-1/2 -translate-x-1/2 px-6 py-2 rounded-full text-[10px] font-black uppercase tracking-widest z-10 border shadow-xl flex items-center gap-3",
                 playerTurn === 1 ? "bg-[#2979ff] text-white border-white/20" : "bg-emerald-500 text-white border-white/20"
               )}
             >
               <Sparkles className="w-3 h-3 animate-pulse" />
               Player {playerTurn}'s Turn
             </motion.div>
           )}

           {/* Real-time Score Display */}
           <div className="w-full grid grid-cols-2 md:grid-cols-4 gap-4 mb-2">
              <div className={cn(
                "bg-[#1a1a1a] border rounded-2xl p-4 flex flex-col items-center relative overflow-hidden transition-all",
                (playerTurn === 1 && gameMode === 'local2p') ? "border-[#2979ff] shadow-lg shadow-[#2979ff]/10 scale-105" : "border-[#262626]"
              )}>
                <p className="text-[8px] text-[#4a4a4a] font-black uppercase tracking-[0.2em] mb-1">Player 1</p>
                <p className="text-xl font-mono font-bold text-white tabular-nums">{score.total}</p>
                {playerTurn === 1 && gameMode === 'local2p' && <div className="absolute top-0 right-0 p-1"><Sparkles className="w-3 h-3 text-[#2979ff]" /></div>}
              </div>
              
              {gameMode === 'local2p' && (
                <div className={cn(
                  "bg-[#1a1a1a] border rounded-2xl p-4 flex flex-col items-center relative overflow-hidden transition-all",
                  playerTurn === 2 ? "border-emerald-500 shadow-lg shadow-emerald-500/10 scale-105" : "border-[#262626]"
                )}>
                  <p className="text-[8px] text-[#4a4a4a] font-black uppercase tracking-[0.2em] mb-1">Player 2</p>
                  <p className="text-xl font-mono font-bold text-white tabular-nums">{p2Score.total}</p>
                  {playerTurn === 2 && <div className="absolute top-0 right-0 p-1"><Sparkles className="w-3 h-3 text-emerald-500" /></div>}
                </div>
              )}

              <div className="hidden md:flex bg-[#1a1a1a] border border-[#262626] rounded-2xl p-4 flex-col items-center">
                 <p className="text-[8px] text-[#4a4a4a] font-black uppercase tracking-[0.2em] mb-1">Queen Status</p>
                 <div className={cn(
                   "w-4 h-4 rounded-full transition-all",
                   score.queen > 0 || p2Score.queen > 0 ? "bg-emerald-500 shadow-lg shadow-emerald-500/50" : "bg-[#ff1744] animate-pulse"
                 )} />
              </div>

              <div className="hidden md:flex bg-[#1a1a1a] border border-[#262626] rounded-2xl p-4 flex-col items-center">
                 <p className="text-[8px] text-[#4a4a4a] font-black uppercase tracking-[0.2em] mb-1">Coins Left</p>
                 <p className="text-xl font-mono font-bold text-[#8e9299]">{coinsRef.current.length}</p>
              </div>
           </div>

           <div 
            ref={boardRef}
            className="relative p-4 sm:p-8 bg-[#262626] rounded-2xl shadow-2xl border border-[#333] touch-none"
            style={{ 
              transform: `scale(${boardScale})`, 
              transformOrigin: 'top center',
              marginBottom: `${(boardScale - 1) * BOARD_SIZE}px`
            }}
           >
                {/* Board Markings Layer */}
                <div 
                    className="absolute inset-4 sm:inset-8 pointer-events-none border-[3px] border-[#333] rounded-sm overflow-hidden"
                    style={{ background: 'radial-gradient(circle at center, #1e1e1e 0%, #171717 100%)' }}
                >
                    {/* Baselines */}
                    <div className="absolute left-8 right-8 bottom-24 h-1 bg-[#333]" />
                    <div className="absolute left-8 right-8 top-24 h-1 bg-[#333]" />
                    {/* Circle */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 border-2 border-[#333] rounded-full" />
                </div>

                <canvas 
                    ref={canvasRef} 
                    className="relative z-10 block rounded-sm cursor-crosshair mx-auto max-w-full"
                    onMouseMove={handleTouchMove}
                    onTouchMove={handleTouchMove}
                />

                {/* Score Floating Labels */}
                <div className="absolute top-0 left-0 p-4 z-20 flex gap-4 w-full justify-between items-start">
                    <div className="bg-black/60 backdrop-blur-md px-3 py-1 rounded border border-[#333] text-[10px] uppercase font-bold tracking-widest text-[#8e9299]">
                       Match Feed: {message}
                    </div>
                </div>
           </div>

           {/* Controls */}
           <div className="w-full flex flex-col sm:flex-row gap-4">
                <div className="flex-1 bg-[#1a1a1a] border border-[#262626] rounded-xl p-6 flex flex-col sm:flex-row items-center gap-6 sm:gap-8">
                   <div className="w-full flex-1 space-y-4">
                      <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-[#4a4a4a]">
                         <span>Striker Power</span>
                         <span className="text-[#2979ff]">{power}%</span>
                      </div>
                      <div className="relative h-2 bg-[#262626] rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-[#2979ff] transition-all duration-75" 
                          style={{ width: `${power}%` }}
                        />
                        <input 
                            type="range" 
                            min="0" 
                            max="100" 
                            value={power} 
                            onChange={(e) => setPower(parseInt(e.target.value))}
                            disabled={gameState !== 'aiming'}
                            className="absolute inset-0 opacity-0 cursor-pointer w-full"
                        />
                      </div>
                   </div>
                   <button 
                    onClick={handleShoot}
                    disabled={gameState !== 'aiming' || power === 0}
                    className="w-full sm:w-auto h-16 px-10 bg-[#2979ff] hover:bg-[#3d91ff] disabled:opacity-20 disabled:cursor-not-allowed rounded-xl flex items-center justify-center gap-3 transition-all active:scale-95 font-black uppercase tracking-widest shadow-lg shadow-[#2979ff]/20"
                   >
                     <Play className="w-5 h-5 fill-current" />
                     Strike
                   </button>
                </div>
                
                <button 
                    onClick={() => {
                        setGameState('idle');
                        setScore({ white: 0, black: 0, queen: 0, total: 0 });
                        setCurrentBet(0);
                        setMessage("Game reset. Place your bet.");
                    }}
                    className="w-full sm:w-16 h-16 bg-[#262626] border border-[#333] hover:border-[#2979ff]/40 rounded-xl flex items-center justify-center transition-colors text-[#8e9299] hover:text-[#2979ff] font-bold uppercase sm:text-xs"
                >
                    <RotateCcw className="w-6 h-6 sm:w-5 sm:h-5" />
                    <span className="ml-2 sm:hidden">Reset</span>
                </button>
           </div>
        </div>

        {/* Stats & Settings Panel */}
        <div className="w-full lg:w-72 flex flex-col gap-4">
            <div className="bg-[#1a1a1a] border border-[#262626] rounded-2xl p-6 shadow-xl relative overflow-hidden group">
                <div className="absolute top-0 left-0 w-1 h-full bg-[#2979ff]" />
                
                <div className="flex items-center justify-between mb-8 cursor-pointer" onClick={() => setIsSettingsOpen(!isSettingsOpen)}>
                    <h3 className="text-[10px] uppercase tracking-[0.2em] text-[#8e9299] font-black">
                        {isSettingsOpen ? 'Engine Settings' : 'Career Statistics'}
                    </h3>
                    {isSettingsOpen ? <RotateCcw className="w-3 h-3 text-[#4a4a4a] hover:text-white transition-colors" /> : <TrendingUp className="w-4 h-4 text-emerald-400" />}
                </div>
                
                {isSettingsOpen ? (
                    <div className="space-y-8">
                        <div className="flex items-center justify-between group/row">
                            <div>
                                <p className="text-xs font-bold text-white">Audio Processing</p>
                                <p className="text-[10px] text-[#4a4a4a]">Haptic sound engine</p>
                            </div>
                            <button 
                                onClick={() => setIsSoundEnabled(!isSoundEnabled)}
                                className={cn(
                                    "w-10 h-5 rounded-full relative transition-all duration-300",
                                    isSoundEnabled ? "bg-[#2979ff] shadow-lg shadow-[#2979ff]/20" : "bg-[#262626]"
                                )}
                            >
                                <motion.div 
                                    animate={{ x: isSoundEnabled ? 22 : 2 }}
                                    className="absolute top-1 w-3 h-3 bg-white rounded-full shadow-sm" 
                                />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <label className="text-[10px] uppercase font-black tracking-widest text-[#4a4a4a]">Visual Themes</label>
                            <div className="grid grid-cols-2 gap-2">
                                {['Classic', 'Modern'].map(theme => (
                                    <button 
                                        key={theme}
                                        onClick={() => setBoardTheme(theme.toLowerCase() as any)}
                                        className={cn(
                                            "py-3 rounded-xl text-[10px] font-bold uppercase tracking-widest border transition-all",
                                            boardTheme === theme.toLowerCase() ? "bg-[#262626] border-[#2979ff] text-white shadow-lg" : "bg-transparent border-[#262626] text-[#4a4a4a] hover:border-[#333]"
                                        )}
                                    >
                                        {theme}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-4">
                            <label className="text-[10px] uppercase font-black tracking-widest text-[#4a4a4a]">Trail Signature</label>
                            <div className="grid grid-cols-4 gap-2">
                                {['#2979ff', '#00e676', '#ff1744', '#fafafa'].map(color => (
                                    <button 
                                        key={color}
                                        onClick={() => setTrailColor(color)}
                                        className={cn(
                                            "w-full aspect-square rounded-xl border-2 transition-all hover:scale-110",
                                            trailColor === color ? "border-white shadow-lg" : "border-transparent opacity-40"
                                        )}
                                        style={{ backgroundColor: color }}
                                    />
                                ))}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="space-y-8">
                        {/* Match Counts */}
                        <div className="grid grid-cols-2 gap-4">
                           <div className="bg-[#121212] p-4 rounded-2xl border border-[#262626]">
                              <p className="text-[8px] text-[#4a4a4a] font-bold uppercase tracking-widest mb-1">Total Pts</p>
                              <p className="text-xl font-mono font-bold text-white tabular-nums">{score.total}</p>
                           </div>
                           <div className="bg-[#121212] p-4 rounded-2xl border border-[#262626]">
                              <p className="text-[8px] text-[#4a4a4a] font-bold uppercase tracking-widest mb-1">Streak</p>
                              <p className="text-xl font-mono font-bold text-emerald-400 tabular-nums">x1</p>
                           </div>
                        </div>

                        {/* Inventory Context */}
                        <div className="bg-gradient-to-br from-[#262626] to-[#121212] p-6 rounded-3xl border border-[#262626] text-center shadow-xl">
                            <span className="text-[10px] uppercase font-black tracking-widest text-[#4a4a4a] block mb-3">Stake Yield</span>
                            <span className="text-3xl font-mono font-bold text-[#fafafa] tracking-tighter">
                                ₨ {currentBet ? (currentBet * 2 - 20) : 0}
                            </span>
                            <p className="text-[8px] text-[#4a4a4a] mt-2 font-bold uppercase tracking-widest">Target Return</p>
                        </div>
                    </div>
                )}
            </div>

            <div className="bg-[#1a1a1a] border border-[#262626] rounded-2xl p-6 flex items-center justify-between group hover:border-[#2979ff]/40 transition-colors cursor-pointer" onClick={() => setIsLeaderboardOpen(true)}>
               <div>
                  <p className="text-[10px] text-[#4a4a4a] font-black uppercase tracking-widest">Global Rank</p>
                  <p className="text-sm font-bold text-white group-hover:text-[#2979ff] transition-colors flex items-center gap-2">
                     #124 <TrendingUp className="w-3 h-3" />
                  </p>
               </div>
               <BarChart2 className="w-5 h-5 text-[#4a4a4a] group-hover:text-[#2979ff] transition-colors" />
            </div>
        </div>
      </main>

      <footer className="mt-auto py-8 text-center text-[#4a4a4a] text-xs uppercase tracking-[0.3em]">
        VTS Better SL • Licensed Betting Hub • 100% Provably Fair
      </footer>

      <DepositModal 
        isOpen={isDepositModalOpen} 
        onClose={() => setIsDepositModalOpen(false)} 
      />

      <WithdrawModal
        isOpen={isWithdrawModalOpen}
        onClose={() => setIsWithdrawModalOpen(false)}
        balance={user?.balance || 0}
      />

      <GameHistoryModal
        isOpen={isGameHistoryOpen}
        onClose={() => setIsGameHistoryOpen(false)}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={(userData) => {
          setUser(userData);
          setIsAuthModalOpen(false);
          setMessage(`Welcome, ${userData.email.split('@')[0]}!`);
        }}
      />

      <AIChatModal
        isOpen={isAIChatOpen}
        onClose={() => setIsAIChatOpen(false)}
      />

      <LeaderboardModal 
        isOpen={isLeaderboardOpen}
        onClose={() => setIsLeaderboardOpen(false)}
        currentUserId={auth.currentUser?.uid}
      />

      {/* AI Assistant Floating Button */}
      <button 
          onClick={() => setIsAIChatOpen(true)}
          className="fixed bottom-6 right-6 w-14 h-14 bg-[#2979ff] hover:bg-[#3d91ff] text-white rounded-full shadow-2xl flex items-center justify-center transition-all hover:scale-110 active:scale-95 z-50 group"
          title="AI Assistant"
      >
          <Bot className="w-7 h-7 group-hover:rotate-12 transition-transform" />
          <div className="absolute right-full mr-4 bg-[#1a1a1a] border border-[#262626] px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest text-[#8e9299] opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-xl">
            Ask AI Assistant
          </div>
      </button>
    </div>
  );
}
