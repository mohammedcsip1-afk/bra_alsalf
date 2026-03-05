'use client';

import { useState, useEffect, useRef } from 'react';
import { RoomData, db } from '@/lib/firebase';
import { ref, update } from 'firebase/database';
import {
    Timer,
    Eye,
    CheckCircle2,
    Trophy,
    ShieldAlert,
    Sparkles,
    AlertCircle,
    RefreshCw,
} from 'lucide-react';
import { clsx } from 'clsx';

// --- Sound & Vibration Helpers ---
const playSound = (freq: number, type: OscillatorType, duration: number) => {
    try {
        const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
    } catch (e) {
        console.error("Audio failed", e);
    }
};

const tickSnd = () => playSound(440, 'sine', 0.1);
const bellSnd = () => {
    playSound(523, 'square', 0.3);
    setTimeout(() => playSound(659, 'square', 0.4), 150);
};
const vibrate = (pattern: number | number[]) => {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate(pattern);
    }
};

interface GameViewProps {
    roomId: string;
    playerId: string;
    roomData: RoomData;
    onExit: () => void;
}

export function GameView({ roomId, playerId, roomData, onExit }: GameViewProps) {
    const [timeLeft, setTimeLeft] = useState(roomData.timerDuration);
    const [showCard, setShowCard] = useState(false);
    const [guess, setGuess] = useState('');
    const lastTickRef = useRef<number>(-1);
    const longPressTimer = useRef<NodeJS.Timeout | null>(null);

    const currentPlayer = roomData.players[playerId];
    const isHost = roomData.hostId === playerId;
    const isOut = currentPlayer?.role === 'outside';
    const players = Object.values(roomData.players);

    // 1. Timer Logic (Syncing with Host's start time)
    useEffect(() => {
        if (!['question', 'vote'].includes(roomData.gamePhase || '') || !roomData.phaseStartTime) {
            return;
        }

        const calculateTime = () => {
            const now = Date.now();
            const elapsed = Math.floor((now - roomData.phaseStartTime!) / 1000);
            const remaining = Math.max(0, roomData.timerDuration - elapsed);
            return remaining;
        };

        const interval = setInterval(() => {
            const remaining = calculateTime();
            setTimeLeft(remaining);

            // Sound effects: Tick at last 10 seconds
            if (remaining <= 10 && remaining > 0 && remaining !== lastTickRef.current) {
                tickSnd();
                lastTickRef.current = remaining;
            }

            if (remaining === 0 && lastTickRef.current !== 0) {
                bellSnd();
                vibrate([300, 100, 300]);
                lastTickRef.current = 0;
                if (isHost) {
                    if (roomData.gamePhase === 'question') moveToVoting();
                    else if (roomData.gamePhase === 'vote') calculateWinner(roomData.players);
                }
            }
        }, 1000);

        return () => clearInterval(interval);
    }, [roomData.gamePhase, roomData.phaseStartTime, roomData.timerDuration, isHost, roomData.players]);

    // Vibrate on Reveal
    useEffect(() => {
        if (roomData.gamePhase === 'reveal') {
            vibrate(200);
        }
    }, [roomData.gamePhase]);

    // 2. Voting Logic: Host watches for all votes completion
    useEffect(() => {
        if (roomData.gamePhase !== 'vote' || !isHost) return;
        const playersArr = Object.values(roomData.players);
        const allVoted = playersArr.every(p => p.hasVoted);
        if (allVoted) calculateWinner(roomData.players);
    }, [roomData.players, roomData.gamePhase, isHost]);

    const startLongPress = () => {
        longPressTimer.current = setTimeout(() => setShowCard(true), 250);
    };

    const endLongPress = () => {
        if (longPressTimer.current) clearTimeout(longPressTimer.current);
        setShowCard(false);
    };

    const moveToVoting = async () => {
        await update(ref(db, `rooms/${roomId}`), {
            gamePhase: 'vote',
            phaseStartTime: Date.now()
        });
    };

    const castVote = async (targetId: string) => {
        if (currentPlayer.hasVoted) return;
        await update(ref(db, `rooms/${roomId}/players/${playerId}`), {
            hasVoted: true,
            voteTarget: targetId
        });
    };

    const calculateWinner = async (playersObj: Record<string, any>) => {
        const playersArr = Object.values(playersObj);
        const votes: Record<string, number> = {};
        playersArr.forEach((p: any) => {
            if (p.voteTarget) votes[p.voteTarget] = (votes[p.voteTarget] || 0) + 1;
        });

        const sortedVotes = Object.entries(votes).sort((a, b) => b[1] - a[1]);
        const maxVotes = sortedVotes[0]?.[1] || 0;
        const topPlayers = sortedVotes.filter(v => v[1] === maxVotes);

        if (topPlayers.length > 1) {
            // It's a tie!
            if ((roomData.voteRound || 1) === 1) {
                // First tie: Restart question phase for re-vote
                const updates: any = {
                    gamePhase: 'question',
                    phaseStartTime: Date.now(),
                    voteRound: 2,
                    isTie: true
                };
                // Reset player votes
                playersArr.forEach(p => {
                    updates[`players/${p.id}/hasVoted`] = false;
                    updates[`players/${p.id}/voteTarget`] = null;
                });
                await update(ref(db, `rooms/${roomId}`), updates);
                // Clear isTie after 3 seconds so students see it
                setTimeout(async () => {
                    await update(ref(db, `rooms/${roomId}`), { isTie: false });
                }, 3000);
            } else {
                // Second tie: End round as tie, go to reveal (nobody voted out)
                await update(ref(db, `rooms/${roomId}`), {
                    gamePhase: 'reveal',
                    votedOutId: null, // null means no one was voted out due to tie
                    isTie: false
                });
            }
        } else if (topPlayers.length === 1) {
            const votedOutId = topPlayers[0][0];
            await update(ref(db, `rooms/${roomId}`), {
                gamePhase: 'reveal',
                votedOutId,
                isTie: false
            });
        } else {
            // No votes cast (timer ran out with no votes)
            await update(ref(db, `rooms/${roomId}`), {
                gamePhase: 'reveal',
                votedOutId: null,
                isTie: false
            });
        }
    };

    const submitGuess = async () => {
        if (!guess.trim()) return;
        const normalizedGuess = guess.trim();
        const correct = normalizedGuess === roomData.secretWord;

        await update(ref(db, `rooms/${roomId}`), {
            status: 'finished',
            winner: correct ? 'outside' : 'players'
        });
    };

    const resetGame = async () => {
        await update(ref(db, `rooms/${roomId}`), {
            status: 'waiting',
            gamePhase: null,
            secretWord: null,
            outPersonId: null,
            votedOutId: null,
            winner: null
        });
    };

    return (
        <div className="flex flex-col min-h-[90vh] pb-8 animate-in fade-in duration-700">
            {/* Tie Notification Overlay */}
            {roomData.isTie && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-md animate-in fade-in zoom-in-95 duration-300">
                    <div className="bg-white p-10 rounded-[3rem] shadow-2xl text-center border-4 border-game-yellow">
                        <div className="w-20 h-20 bg-game-yellow/10 rounded-full flex items-center justify-center mx-auto mb-6">
                            <span className="text-5xl animate-bounce">⚖️</span>
                        </div>
                        <h2 className="text-4xl font-black text-gray-900 mb-2">تعادل!</h2>
                        <p className="text-gray-500 font-bold mb-4">الأصوات متساوية.. <br /> ارجعوا تناقشوا مرة ثانية وبتركيز!</p>
                        <div className="h-1 bg-game-yellow/20 rounded-full w-full overflow-hidden">
                            <div className="h-full bg-game-yellow animate-progress-shrink" style={{ animationDuration: '3s' }} />
                        </div>
                    </div>
                </div>
            )}

            {/* ProgressBar/Timer */}
            <div className="flex items-center justify-between mb-8 px-2 mt-4">
                <div className="flex gap-1.5 h-1.5 flex-1 mx-4">
                    {['question', 'vote', 'reveal'].map((p) => (
                        <div
                            key={p}
                            className={clsx(
                                "h-full rounded-full flex-1 transition-all duration-500",
                                roomData.gamePhase === p ? "bg-game-purple shadow-[0_0_8px_#7C4DFF]" : "bg-gray-200"
                            )}
                        />
                    ))}
                </div>
                <div className={clsx(
                    "bg-white px-4 py-2 rounded-2xl shadow-sm border border-gray-100 flex items-center gap-2 transition-all",
                    timeLeft <= 10 && roomData.gamePhase === 'question' ? "scale-110 border-red-500 shadow-lg shadow-red-100" : ""
                )}>
                    <Timer className={clsx("w-5 h-5", timeLeft <= 10 && roomData.gamePhase === 'question' ? "text-red-500 animate-pulse" : "text-game-purple")} />
                    <span className={clsx("font-black text-xl", timeLeft <= 10 && roomData.gamePhase === 'question' ? "text-red-500" : "text-gray-700")}>
                        {roomData.gamePhase === 'reveal' ? 'النتيجة' : timeLeft}
                    </span>
                </div>
            </div>

            {roomData.gamePhase === 'question' && (
                <div className="flex-1 flex flex-col items-center">
                    <div className="text-center mb-10">
                        <h2 className="text-3xl font-black text-gray-900 mb-2">مرحلة النقاش</h2>
                        <div className="bg-game-purple/5 px-6 py-2 rounded-full inline-block">
                            <p className="text-game-purple font-black">القسم: {roomData.category}</p>
                        </div>
                    </div>

                    <div
                        onMouseDown={startLongPress} onMouseUp={endLongPress}
                        onTouchStart={startLongPress} onTouchEnd={endLongPress}
                        className={clsx(
                            "w-full aspect-[4/5] max-w-[300px] game-card p-0 flex flex-col items-center justify-center relative cursor-pointer select-none overflow-hidden transition-all duration-300",
                            showCard ? "border-game-purple ring-8 ring-game-purple/5 scale-105" : "border-dashed border-4 border-gray-200 text-gray-400 hover:border-game-purple/30"
                        )}
                    >
                        {showCard ? (
                            <div className="flex flex-col items-center animate-in zoom-in duration-200 text-center p-8">
                                {isOut ? (
                                    <>
                                        <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mb-6">
                                            <ShieldAlert className="w-12 h-12 text-red-500" />
                                        </div>
                                        <h3 className="text-3xl font-black text-red-600 mb-2">أنت برة السالفة!</h3>
                                        <p className="text-red-400 font-bold">حاول تعرف همّ عن شنو يحجون</p>
                                    </>
                                ) : (
                                    <>
                                        <div className="w-20 h-20 bg-game-purple/10 rounded-full flex items-center justify-center mb-6">
                                            <span className="text-4xl">🤫</span>
                                        </div>
                                        <p className="text-gray-400 font-bold mb-1 uppercase text-sm tracking-widest">{roomData.category}</p>
                                        <h3 className="text-5xl font-black text-game-purple leading-tight">{roomData.secretWord}</h3>
                                    </>
                                )}
                                <p className="mt-8 text-xs text-gray-300 font-bold bg-gray-100 px-4 py-2 rounded-full">ارفع إصبعك للإخفاء</p>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center gap-6 p-8">
                                <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center border-2 border-dashed border-gray-200">
                                    <Eye className="w-10 h-10 opacity-20" />
                                </div>
                                <p className="text-2xl font-black text-center text-gray-300">اضغط مطولاً<br />لرؤية الكلمة</p>
                            </div>
                        )}
                    </div>
                    {isHost && <button onClick={moveToVoting} className="mt-12 btn-secondary px-12 py-4">انهاء الوقت والانتقال للتصويت</button>}
                </div>
            )}

            {roomData.gamePhase === 'vote' && (
                <div className="flex-1 flex flex-col animate-in slide-in-from-right-4">
                    <div className="text-center mb-8">
                        <h2 className="text-3xl font-black text-gray-900 mb-2">من هو برة السالفة؟</h2>
                        <p className="text-gray-500 font-medium">اختار الشخص اللي تشك بيه</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3 mb-8">
                        {players.map((p) => {
                            if (p.id === playerId) return null;
                            const isSelected = currentPlayer.voteTarget === p.id;
                            return (
                                <button
                                    key={p.id}
                                    disabled={currentPlayer.hasVoted}
                                    onClick={() => castVote(p.id)}
                                    className={clsx(
                                        "game-card py-6 flex flex-col items-center justify-center transition-all relative",
                                        currentPlayer.hasVoted && !isSelected ? "opacity-40 grayscale" : "",
                                        isSelected ? "border-game-purple ring-4 ring-game-purple/10 bg-game-purple/5 shadow-lg" : "hover:border-game-purple/20"
                                    )}
                                >
                                    <div className={clsx(
                                        "w-16 h-16 rounded-2xl flex items-center justify-center text-3xl mb-3 shadow-inner",
                                        p.color || "bg-gray-100"
                                    )}>
                                        {p.avatar || '👤'}
                                    </div>
                                    <p className="font-black text-gray-800 text-lg">{p.name}</p>
                                    {isSelected && <div className="absolute top-2 right-2 bg-game-purple text-white p-1 rounded-full"><CheckCircle2 className="w-4 h-4" /></div>}
                                </button>
                            );
                        })}
                    </div>
                    {currentPlayer.hasVoted && (
                        <div className="text-center py-8 bg-game-purple/5 rounded-[2.5rem] border-2 border-dashed border-game-purple/20">
                            <div className="flex items-center justify-center gap-2 mb-2">
                                <span className="w-2 h-2 bg-game-purple rounded-full animate-bounce" />
                                <span className="w-2 h-2 bg-game-purple rounded-full animate-bounce [animation-delay:-0.15s]" />
                                <span className="w-2 h-2 bg-game-purple rounded-full animate-bounce [animation-delay:-0.3s]" />
                            </div>
                            <p className="text-game-purple font-black text-lg">بانتظار بقية اللاعبين يعطون رأيهم...</p>
                        </div>
                    )}
                </div>
            )}

            {roomData.gamePhase === 'reveal' && (
                <div className="flex-1 flex flex-col animate-in zoom-in-95">
                    {roomData.status !== 'finished' ? (
                        <div className="flex flex-col items-center">
                            <h2 className="text-2xl font-black text-gray-500 mb-6 font-arabic uppercase tracking-widest">
                                {roomData.votedOutId ? "المصوت له هو:" : "النتيجة: تعادل!"}
                            </h2>
                            {roomData.votedOutId ? (
                                <div className="w-full game-card py-12 flex flex-col items-center border-game-purple border-4 relative overflow-hidden">
                                    <div className={clsx(
                                        "w-24 h-24 rounded-3xl flex items-center justify-center text-5xl mb-6 shadow-xl relative z-10",
                                        roomData.players[roomData.votedOutId!]?.color || "bg-game-purple"
                                    )}>
                                        {roomData.players[roomData.votedOutId!]?.avatar || '👤'}
                                    </div>
                                    <h3 className="text-4xl font-black text-gray-900 relative z-10">{roomData.players[roomData.votedOutId!]?.name}</h3>
                                    <div className="absolute top-[-20%] left-[-10%] w-40 h-40 bg-game-purple/10 rounded-full blur-3xl" />
                                </div>
                            ) : (
                                <div className="w-full game-card py-12 flex flex-col items-center border-game-yellow border-4 relative overflow-hidden bg-game-yellow/5">
                                    <div className="w-24 h-24 rounded-3xl bg-game-yellow flex items-center justify-center text-5xl mb-6 shadow-xl relative z-10">
                                        ⚖️
                                    </div>
                                    <h3 className="text-4xl font-black text-gray-900 relative z-10">ماكو اتفاق!</h3>
                                    <p className="text-game-yellow-dark font-black relative z-10 mt-2">الأصوات تعادلت مرتين..</p>
                                    <div className="absolute top-[-20%] left-[-10%] w-40 h-40 bg-game-yellow/20 rounded-full blur-3xl" />
                                </div>
                            )}

                            {(roomData.votedOutId === roomData.outPersonId || roomData.votedOutId === null) ? (
                                <div className="w-full mt-8">
                                    <div className={clsx(
                                        "p-8 rounded-[2.5rem] text-white text-center shadow-xl mb-8 transform hover:scale-[1.02] transition-transform",
                                        roomData.votedOutId === null ? "bg-game-purple" : "bg-green-500"
                                    )}>
                                        <Sparkles className="w-8 h-8 text-game-yellow mx-auto mb-2 animate-spin" />
                                        <h4 className="text-3xl font-black">
                                            {roomData.votedOutId === null ? "تعادل سيد الموقف!" : "عفية عليكم!"}
                                        </h4>
                                        <p className="font-bold opacity-80 mt-1">
                                            {roomData.votedOutId === null ? "بما أنكم ما اتفقتوا، برة السالفة راح يحاول يحزر" : "كشفتوا برة السالفة"}
                                        </p>
                                    </div>
                                    {isOut ? (
                                        <div className="game-card bg-game-purple-dark text-white p-8 border-none ring-4 ring-white/20">
                                            <div className="flex items-center gap-3 mb-6">
                                                <AlertCircle className="w-6 h-6 text-game-yellow" />
                                                <p className="font-black text-xl">فرصتك الأخيرة!</p>
                                            </div>
                                            <p className="font-bold mb-4 text-white/70">شنو جانت الكلمة؟ لو عرفتها تربح نقطة وتعوض خسارتك:</p>
                                            <input
                                                type="text" className="w-full py-5 text-center rounded-2xl text-black font-black mb-4 text-2xl shadow-inner focus:ring-4 focus:ring-game-yellow/50 outline-none"
                                                value={guess} onChange={(e) => setGuess(e.target.value)}
                                                placeholder="اكتب توقعك هنا..."
                                            />
                                            <button onClick={submitGuess} className="w-full bg-game-yellow text-black py-5 rounded-2xl font-black text-xl shadow-lg active:translate-y-1 transition-transform">تأكيد التخمين</button>
                                        </div>
                                    ) : (
                                        <div className="game-card text-center py-10 border-dashed border-2 bg-gray-50">
                                            <div className="flex flex-col items-center gap-3">
                                                <span className="w-12 h-12 bg-white rounded-full flex items-center justify-center animate-spin"><RefreshCw className="text-game-purple w-6 h-6" /></span>
                                                <p className="text-gray-400 text-xl font-black">بانتظار "برة السالفة"<br />يخمن الكلمة...</p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="w-full mt-8">
                                    <div className="bg-red-500 p-8 rounded-[2.5rem] text-white text-center shadow-xl mb-8">
                                        <h4 className="text-3xl font-black">خسرتوا! 😭</h4>
                                        <p className="font-bold opacity-80 mt-1">ظلمتوا الرجال وهو وداخل السالفة</p>
                                    </div>
                                    <div className="game-card bg-white border-4 border-game-yellow text-center py-10 relative overflow-hidden">
                                        <p className="font-bold text-gray-400 mb-2 uppercase text-xs tracking-widest z-10 relative">برة السالفة الحقيقي جان:</p>
                                        <h3 className="text-3xl font-black text-black z-10 relative mb-6">
                                            {players.find(p => p.role === 'outside')?.name}
                                        </h3>
                                        <div className="h-px bg-gray-100 w-1/2 mx-auto mb-6" />
                                        <p className="font-bold text-gray-400 mb-2 uppercase text-xs tracking-widest z-10 relative">والكلمة السرية جانت:</p>
                                        <h3 className="text-5xl font-black text-game-purple animate-bounce z-10 relative">{roomData.secretWord}</h3>
                                        <div className="absolute bottom-[-20%] right-[-10%] w-32 h-32 bg-game-yellow/20 rounded-full blur-2xl" />
                                    </div>
                                    {isHost && <button onClick={() => update(ref(db, `rooms/${roomId}`), { status: 'finished' })} className="btn-primary w-full mt-8 shadow-xl">النتائج النهائية</button>}
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center pt-8">
                            <div className="relative mb-8">
                                <Trophy className="w-28 h-28 text-game-yellow animate-bounce" />
                                <Sparkles className="absolute top-0 right-0 w-8 h-8 text-game-purple animate-pulse" />
                            </div>
                            <h2 className="text-4xl font-black text-gray-900 mb-2 font-arabic">انتهت اللعبة</h2>
                            <p className="text-gray-500 font-bold mb-10 text-xl">مبروك للفائزين!</p>

                            <div className="w-full game-card text-center mb-10 border-4 border-game-yellow bg-white p-12 shadow-xl relative overflow-hidden">
                                <p className="text-gray-400 font-bold text-lg mb-2 uppercase tracking-tighter">الفائز في هذه الجولة:</p>
                                <h3 className="text-5xl font-black text-gray-900 z-10 relative">
                                    {roomData.winner === 'outside' ? 'برة السالفة 🦹' : 'اللاعبين الأذكياء 👥'}
                                </h3>
                                <div className="absolute top-0 right-0 w-32 h-32 bg-game-yellow/5 rounded-full blur-3xl" />
                            </div>

                            <div className="w-full space-y-4">
                                {isHost && (
                                    <button onClick={resetGame} className="btn-primary w-full flex items-center justify-center gap-3 py-6 text-2xl shadow-xl hover:scale-[1.02] transition-transform">
                                        <RefreshCw className="w-8 h-8" />
                                        لعب مرة ثانية؟
                                    </button>
                                )}
                                <button onClick={() => onExit()} className="w-full py-5 text-gray-400 font-black text-xl hover:bg-gray-100 rounded-2xl transition-colors">
                                    الرجوع للرئيسية
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
