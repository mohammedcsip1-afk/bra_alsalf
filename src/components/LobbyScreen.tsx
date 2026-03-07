'use client';

import { RoomData, startGame, db, wordCategories } from '@/lib/firebase';
import { ref, remove } from 'firebase/database';
import { Copy, Play, LogOut, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { clsx } from 'clsx';

interface LobbyScreenProps {
  roomId: string;
  playerId: string;
  roomData: RoomData;
  onLeave: () => void;
  onError: (msg: string) => void;
}

import { Chat } from './Chat';

export function LobbyScreen({ roomId, playerId, roomData, onLeave, onError }: LobbyScreenProps) {
  const [starting, setStarting] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('رياضة');

  if (!roomData) return null;

  const players = Object.values(roomData?.players || {});
  const isHost = roomData?.hostId === playerId;
  const canStart = players.length >= 3;

  const copyCode = () => {
    navigator.clipboard.writeText(roomId);
    alert('تم نسخ الكود!');
  };

  const handleStart = async () => {
    if (!canStart) return onError("تحتاج إلى 3 لاعبين على الأقل للبدء");
    setStarting(true);
    try {
      await startGame(roomId, selectedCategory);
    } catch (err: any) {
      onError(err.message);
      setStarting(false);
    }
  };

  const handleLeave = async () => {
    if (isHost) {
      await remove(ref(db, `rooms/${roomId}`));
    } else {
      await remove(ref(db, `rooms/${roomId}/players/${playerId}`));
    }
    onLeave();
  };

  const categories = Object.keys(wordCategories);

  return (
    <div className="flex flex-col min-h-[85vh] animate-in fade-in zoom-in-95 duration-500">
      {/* Header Info */}
      <div className="game-card bg-gradient-to-br from-game-purple to-game-purple-dark text-white border-none mb-6 relative overflow-hidden">
        <div className="relative z-10 flex items-center justify-between">
          <div>
            <p className="text-white/60 text-sm font-bold mb-1">كود الغرفة</p>
            <h2 className="text-4xl font-black tracking-widest">{roomId}</h2>
          </div>
          <button
            onClick={copyCode}
            className="w-12 h-12 bg-white/20 hover:bg-white/30 rounded-2xl flex items-center justify-center transition-colors backdrop-blur-sm"
          >
            <Copy className="w-5 h-5" />
          </button>
        </div>
        <div className="absolute top-[-20%] right-[-10%] w-32 h-32 bg-white/10 rounded-full blur-2xl" />
      </div>

      {/* Category Selection for Host */}
      {isHost && (
        <div className="game-card mb-6 border-game-yellow/30 bg-game-yellow/5">
          <label className="block text-sm font-bold text-game-yellow-dark mb-3 text-right">اختر قسم الكلمات</label>
          <div className="grid grid-cols-2 gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={clsx(
                  "py-3 rounded-xl text-sm font-bold transition-all border-2",
                  selectedCategory === cat
                    ? "bg-game-yellow border-game-yellow-dark text-black shadow-lg scale-105"
                    : "bg-white border-gray-100 text-gray-400 hover:border-game-yellow/20"
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      )}

      {!isHost && (
        <div className="game-card mb-6 border-dashed border-2 border-game-purple/20 bg-game-purple/5 text-center py-4">
          <p className="text-game-purple font-bold">القسم المختار: {selectedCategory}</p>
        </div>
      )}

      {/* Players List */}
      <div className="flex-1 space-y-4 mb-8">
        <div className="flex items-center justify-between px-2">
          <h3 className="text-xl font-black text-gray-800 flex items-center gap-2">
            اللاعبين
            <span className="bg-game-purple/10 text-game-purple text-sm px-3 py-1 rounded-full">
              {players.length} / 10
            </span>
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-3">
          {players.map((p) => (
            <div
              key={p.id}
              className={`game-card py-4 flex items-center justify-between animate-in slide-in-from-right-4 transition-all duration-300 ${p.id === playerId ? 'border-game-purple ring-2 ring-game-purple/10' : ''
                }`}
            >
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-inner relative text-2xl ${p.color || (p.isHost ? 'bg-game-yellow text-black' : 'bg-game-purple/10 text-game-purple')
                  }`}>
                  {p.isHost && <ShieldCheck className="w-5 h-5 text-white absolute -top-1 -right-1 bg-game-yellow rounded-full p-0.5 shadow-md border-2 border-white" />}
                  {p.avatar || '👤'}
                </div>
                <div>
                  <p className="font-black text-lg text-gray-800">
                    {p.name}
                    {p.id === playerId && <span className="text-game-purple text-xs font-bold mr-2">(أنت)</span>}
                  </p>
                  <p className="text-xs text-gray-400 font-bold uppercase">{p.isHost ? 'المضيف' : 'لاعب'}</p>
                </div>
              </div>
              {p.isHost && (
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(34,197,94,0.5)]" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Footer Controls */}
      <div className="space-y-4">
        {isHost ? (
          <button
            disabled={starting}
            onClick={handleStart}
            className={`btn-primary w-full flex items-center justify-center gap-3 ${!canStart ? 'opacity-50 grayscale cursor-not-allowed shadow-none translate-y-2' : ''}`}
          >
            <Play className="w-6 h-6 fill-current" />
            بدء اللعبة
          </button>
        ) : (
          <div className="game-card bg-white text-center py-6 border-dashed border-2 border-gray-200 shadow-none">
            <p className="text-gray-400 font-bold flex items-center justify-center gap-2">
              <span className="w-2 h-2 bg-game-yellow rounded-full animate-ping" />
              بانتظار المضيف...
            </p>
          </div>
        )}

        <button
          onClick={handleLeave}
          className="w-full py-4 text-red-500 font-black flex items-center justify-center gap-2"
        >
          <LogOut className="w-5 h-5" />
          مغادرة
        </button>
      </div>

      <div className="mt-4 mb-8">
        <Chat roomId={roomId} playerId={playerId} roomData={roomData} />
      </div>
    </div>
  );
}
