'use client';

import { useState, useEffect, useRef } from 'react';
import { db, ChatMessage, RoomData, sendMessage } from '@/lib/firebase';
import { ref, onValue, off, limitToLast, query, update as dbUpdate } from 'firebase/database';
import { Send, MessageCircle, User, HelpCircle } from 'lucide-react';
import { clsx } from 'clsx';

interface ChatProps {
    roomId: string;
    playerId: string;
    roomData: RoomData;
}

export function Chat({ roomId, playerId, roomData }: ChatProps) {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [text, setText] = useState('');
    const scrollRef = useRef<HTMLDivElement>(null);
    const [targetId, setTargetId] = useState<string | null>(null);

    const isAskingTurn = roomData?.gamePhase === 'question' && roomData?.currentTurnId === playerId && roomData?.turnStatus === 'asking';
    const isAnsweringTurn = roomData?.gamePhase === 'question' && roomData?.targetPlayerId === playerId && roomData?.turnStatus === 'answering';
    const canSend = roomData?.gamePhase !== 'question' || isAskingTurn || isAnsweringTurn;

    useEffect(() => {
        const messagesRef = query(ref(db, `rooms/${roomId}/messages`), limitToLast(50));
        const handleData = (snapshot: any) => {
            const data = snapshot.val();
            if (data) {
                const msgs = Object.values(data) as ChatMessage[];
                setMessages(msgs.sort((a, b) => a.timestamp - b.timestamp));
            } else {
                setMessages([]);
            }
        };

        onValue(messagesRef, handleData);
        return () => off(messagesRef, 'value', handleData);
    }, [roomId]);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTo({
                top: scrollRef.current.scrollHeight,
                behavior: 'smooth'
            });
        }
    }, [messages]);

    const handleSend = async () => {
        if (!text.trim() || !canSend) return;

        if (roomData?.secretWord) {
            const normalize = (str: string) => {
                return str.trim()
                    .replace(/[أإآ]/g, 'ا')
                    .replace(/ة/g, 'ه')
                    .replace(/\s+/g, ' ')
                    .toLowerCase();
            };
            if (normalize(text).includes(normalize(roomData.secretWord))) {
                alert("لك عيني! ممنوع تكتب الكلمة السرية بالشات وتخرب اللعب!");
                return;
            }
        }

        if (roomData?.gamePhase === 'question') {
            if (isAskingTurn) {
                if (!targetId) {
                    alert("يا بطل، اختار واحد تسأله أول شي!");
                    return;
                }
                await sendMessage(roomId, {
                    senderId: playerId,
                    senderName: roomData?.players?.[playerId]?.name || "لاعب",
                    text: text,
                    type: 'question',
                    targetPlayerId: targetId
                });
                await dbUpdate(ref(db, `rooms/${roomId}`), {
                    turnStatus: 'answering',
                    targetPlayerId: targetId
                });
            } else if (isAnsweringTurn) {
                await sendMessage(roomId, {
                    senderId: playerId,
                    senderName: roomData?.players?.[playerId]?.name || "لاعب",
                    text: text,
                    type: 'chat'
                });

                // Move to next turn
                const playersArr = Object.values(roomData?.players || {});
                const currentIndex = playersArr.findIndex(p => p.id === roomData?.currentTurnId);
                const nextIndex = (currentIndex + 1) % playersArr.length;

                await dbUpdate(ref(db, `rooms/${roomId}`), {
                    currentTurnId: playersArr[nextIndex].id,
                    targetPlayerId: null,
                    turnStatus: 'asking'
                });
            }
        } else {
            await sendMessage(roomId, {
                senderId: playerId,
                senderName: roomData?.players?.[playerId]?.name || "لاعب",
                text,
                type: 'chat'
            });
        }

        setText('');
        setTargetId(null);
    };

    return (
        <div className="flex flex-col h-[500px] bg-white/40 backdrop-blur-xl rounded-[2.5rem] shadow-[0_20px_50px_rgba(0,0,0,0.1)] overflow-hidden border border-white/60">
            {/* Premium Header */}
            <div className="bg-gradient-to-r from-game-purple to-game-purple-dark p-5 text-white flex items-center justify-between shadow-lg relative overflow-hidden">
                <div className="flex items-center gap-3 z-10">
                    <div className="w-10 h-10 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-md">
                        <MessageCircle className="w-6 h-6" />
                    </div>
                    <div>
                        <span className="font-black text-xl block leading-none mb-1">سوالف الغرفة</span>
                        <span className="text-[10px] items-center flex gap-1 font-bold opacity-70">
                            <span className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
                            {Object.keys(roomData?.players || {}).length} لاعبين متصلين
                        </span>
                    </div>
                </div>

                {roomData?.gamePhase === 'question' && (
                    <div className={clsx(
                        "z-10 px-4 py-2 rounded-2xl font-black text-xs shadow-inner transition-colors",
                        isAskingTurn || isAnsweringTurn ? "bg-game-yellow text-black" : "bg-white/10 text-white/80"
                    )}>
                        {isAskingTurn ? "دورك تسأل ❓" : isAnsweringTurn ? "جاوبهم يا بطل 🗣️" : `دور ${roomData?.players?.[roomData.currentTurnId!]?.name}`}
                    </div>
                )}

                {/* Decoration */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
            </div>

            {/* Status Banner */}
            {roomData?.gamePhase === 'question' && (
                <div className="bg-game-yellow/5 px-4 py-2.5 border-b border-game-yellow/10 flex items-center justify-center gap-2">
                    <HelpCircle className="w-4 h-4 text-game-yellow-dark" />
                    <p className="text-[11px] font-black text-game-yellow-dark tracking-tight">
                        {roomData?.turnStatus === 'asking'
                            ? `${roomData?.players?.[roomData.currentTurnId!]?.name} يفتكر منو يسأل...`
                            : `${roomData?.players?.[roomData.currentTurnId!]?.name} ورط ${roomData?.players?.[roomData.targetPlayerId!]?.name}`
                        }
                    </p>
                </div>
            )}

            {/* Message Area */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth bg-gradient-to-b from-transparent to-white/20">
                {messages.length === 0 && (
                    <div className="h-full flex flex-col items-center justify-center opacity-20 transform -translate-y-4">
                        <div className="w-20 h-20 bg-gray-200 rounded-full flex items-center justify-center mb-4">
                            <MessageCircle className="w-10 h-10 text-gray-400" />
                        </div>
                        <p className="text-sm font-black text-gray-400">ابدأ السوالف، محد يحجي!</p>
                    </div>
                )}

                {messages.map((m) => {
                    const isMe = m.senderId === playerId;
                    const sender = roomData?.players?.[m.senderId];
                    const isQuestion = m.type === 'question';

                    return (
                        <div key={m.id} className={clsx(
                            "flex gap-3 group animate-in fade-in slide-in-from-bottom-4 duration-500",
                            isMe ? "flex-row-reverse" : "flex-row"
                        )}>
                            {/* Avatar */}
                            <div className={clsx(
                                "w-10 h-10 rounded-2xl flex-shrink-0 flex items-center justify-center text-xl shadow-md border-2 border-white",
                                sender?.color || "bg-gray-200"
                            )}>
                                {sender?.avatar || '👤'}
                            </div>

                            <div className={clsx(
                                "flex flex-col max-w-[75%]",
                                isMe ? "items-end" : "items-start"
                            )}>
                                <span className="text-[10px] font-black text-gray-400 mb-1 px-1">
                                    {isMe ? "أنت" : m.senderName}
                                </span>

                                <div className={clsx(
                                    "px-4 py-3 rounded-[1.5rem] text-sm font-bold shadow-sm relative transition-all group-hover:shadow-md",
                                    isMe
                                        ? "bg-game-purple text-white rounded-tr-none"
                                        : "bg-white text-gray-700 rounded-tl-none border border-gray-100",
                                    isQuestion ? "bg-game-yellow text-black ring-4 ring-game-yellow/20 border-none scale-[1.02]" : ""
                                )}>
                                    {isQuestion && (
                                        <div className="flex flex-col gap-1 mb-2 pb-1 border-b border-black/5">
                                            <div className="flex items-center gap-1.5 ">
                                                <HelpCircle className="w-3.5 h-3.5" />
                                                <span className="text-[10px] font-black uppercase tracking-widest text-black/60">سؤال موجه إلى:</span>
                                            </div>
                                            <div className="flex items-center gap-2 bg-black/5 py-1 px-2 rounded-xl">
                                                <span className="text-lg">{roomData?.players?.[m.targetPlayerId!]?.avatar}</span>
                                                <span className="text-xs font-black">{roomData?.players?.[m.targetPlayerId!]?.name}</span>
                                            </div>
                                        </div>
                                    )}
                                    <p className="leading-relaxed leading-arabic">{m.text}</p>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Quick Actions (Target Selection) */}
            {isAskingTurn && (
                <div className="px-6 py-4 bg-white/60 border-t border-white/80 animate-in slide-in-from-bottom-2">
                    <div className="flex items-center gap-2 mb-3">
                        <User className="w-4 h-4 text-game-purple" />
                        <p className="text-xs font-black text-gray-600">اختار الشخص اللي راح تسأله:</p>
                    </div>
                    <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                        {Object.values(roomData?.players || {}).map(p => {
                            if (p.id === playerId) return null;
                            const isSelected = targetId === p.id;
                            return (
                                <button
                                    key={p.id}
                                    onClick={() => setTargetId(p.id)}
                                    className={clsx(
                                        "px-4 py-2.5 rounded-2xl text-xs font-black whitespace-nowrap transition-all flex items-center gap-2 border-2",
                                        isSelected
                                            ? "bg-game-yellow border-game-yellow-dark text-black shadow-lg scale-105"
                                            : "bg-white/80 border-gray-100 text-gray-500 hover:border-game-purple/20"
                                    )}
                                >
                                    <span>{p.avatar}</span>
                                    {p.name}
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Rich Input Area */}
            <div className="p-6 bg-white border-t border-gray-100 shadow-[0_-10px_30px_rgba(0,0,0,0.02)]">
                <div className="relative group">
                    <input
                        type="text"
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                        disabled={!canSend}
                        placeholder={canSend ? "اكتب حجيك هنا..." : "مو دورك هسه، انتظرهم... "}
                        className={clsx(
                            "w-full bg-gray-50/50 border-2 rounded-[2rem] pl-4 pr-16 py-4 text-sm font-bold outline-none transition-all",
                            canSend
                                ? "focus:bg-white focus:border-game-purple/20 focus:shadow-[0_0_20px_rgba(124,77,255,0.05)]"
                                : "opacity-50 cursor-not-allowed"
                        )}
                    />
                    <button
                        onClick={handleSend}
                        disabled={!canSend || !text.trim()}
                        className={clsx(
                            "absolute right-2 top-2 w-12 h-12 rounded-[1.5rem] flex items-center justify-center transition-all shadow-md group-hover:scale-105 active:scale-95",
                            canSend && text.trim()
                                ? "bg-game-purple text-white shadow-game-purple/20"
                                : "bg-gray-200 text-gray-400 opacity-50 pointer-events-none"
                        )}
                    >
                        <Send className="w-5 h-5" />
                    </button>
                </div>

                {!canSend && roomData?.gamePhase === 'question' && (
                    <div className="flex items-center justify-center gap-2 mt-4 animate-pulse">
                        <div className="w-1.5 h-1.5 bg-red-400 rounded-full" />
                        <p className="text-[10px] font-black text-red-400">
                            على كيفك، انتظر {roomData?.players?.[roomData.turnStatus === 'asking' ? roomData.currentTurnId! : roomData.targetPlayerId!]?.name || "اللاعب"} يكمل كلامه
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
