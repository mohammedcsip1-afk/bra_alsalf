'use client';

import { useState } from 'react';
import { createRoom, joinRoom } from '@/lib/firebase';
import { Plus, Users, Globe, ArrowLeft, Gamepad2 } from 'lucide-react';
import { clsx } from 'clsx';

interface HomeScreenProps {
  playerId: string;
  onJoined: (roomId: string) => void;
  onError: (msg: string) => void;
}

export function HomeScreen({ playerId, onJoined, onError }: HomeScreenProps) {
  const [view, setView] = useState<'main' | 'join'>('main');
  const [roomCode, setRoomCode] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [timerDuration, setTimerDuration] = useState(60);

  // Load saved name
  useState(() => {
    if (typeof window !== 'undefined') {
      const savedName = localStorage.getItem('barat_player_name');
      if (savedName) setName(savedName);
    }
  });

  const handleCreate = async () => {
    if (!name.trim()) return onError("يرجى إدخال اسمك أولاً");
    setLoading(true);
    try {
      const id = await createRoom(playerId, name, timerDuration);
      if (id) {
        localStorage.setItem('barat_room_id', id);
        localStorage.setItem('barat_player_name', name);
        onJoined(id);
      }
    } catch (err: any) {
      console.error("Firebase Error:", err);
      onError(err.message || "فشل الاتصال بـ Firebase");
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    if (!name.trim()) return onError("يرجى إدخال اسمك أولاً");
    if (!roomCode.trim()) return onError("يرجى إدخال كود الغرفة");
    setLoading(true);
    try {
      const code = roomCode.toUpperCase();
      await joinRoom(code, playerId, name);
      localStorage.setItem('barat_room_id', code);
      localStorage.setItem('barat_player_name', name);
      onJoined(code);
    } catch (err: any) {
      onError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center pt-12 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Logo Section */}
      <div className="mb-12 text-center">
        <div className="w-24 h-24 bg-game-purple rounded-[32%_68%_55%_45%_/_47%_38%_62%_53%] flex items-center justify-center mx-auto mb-6 shadow-xl animate-bounce-subtle">
          <Gamepad2 className="w-12 h-12 text-white" />
        </div>
        <h1 className="text-5xl font-black text-gray-900 mb-2 tracking-tighter">برة السالفة من باب الشرجي </h1>
        <p className="text-gray-500 font-medium">المبرمج محمد هو الذي برمج هذه اللعبة بحب🤍</p>
      </div>

      <div className="w-full space-y-4">
        {/* Name Input */}
        <div className="game-card mb-6">
          <label className="block text-sm font-bold text-gray-400 mb-2 text-right">اسم اللاعب</label>
          <input
            type="text"
            placeholder="أدخل اسمك هنا..."
            className="w-full text-2xl font-bold bg-transparent border-none focus:outline-none placeholder:text-gray-300 text-right"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        {view === 'main' ? (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
            {/* Timer Selection for Host */}
            <div className="game-card bg-game-purple/5 border-game-purple/10">
              <label className="block text-sm font-bold text-game-purple/60 mb-3 text-right">مدة المؤقت (ثوانٍ)</label>
              <div className="flex flex-wrap gap-2 mb-4">
                {[60, 120, 180, 300].map((t) => (
                  <button
                    key={t}
                    onClick={() => setTimerDuration(t)}
                    className={clsx(
                      "flex-1 min-w-[60px] py-2 rounded-xl text-sm font-bold transition-all",
                      timerDuration === t
                        ? "bg-game-purple text-white shadow-lg scale-105"
                        : "bg-white text-game-purple border border-game-purple/20 hover:bg-game-purple/10"
                    )}
                  >
                    {t >= 60 ? `${t / 60}د` : `${t}ث`}
                  </button>
                ))}
              </div>
              <div className="relative">
                <input
                  type="number"
                  placeholder="وقت مخصص (بالثواني)..."
                  className="w-full py-3 px-4 rounded-xl bg-white border border-game-purple/20 text-right font-bold focus:outline-none focus:ring-2 focus:ring-game-purple/50"
                  value={timerDuration}
                  onChange={(e) => setTimerDuration(parseInt(e.target.value) || 0)}
                />
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm font-bold">ثانية</span>
              </div>
            </div>

            <button
              disabled={loading}
              onClick={handleCreate}
              className="btn-primary w-full flex items-center justify-center gap-2 group"
            >
              <Plus className="w-6 h-6 group-hover:rotate-90 transition-transform" />
              إنشاء غرفة جديدة
            </button>
            <button
              onClick={() => setView('join')}
              className="btn-secondary w-full flex items-center justify-center gap-2"
            >
              <Users className="w-6 h-6" />
              انضمام لغرفة
            </button>
          </div>
        ) : (
          <div className="space-y-4 animate-in fade-in slide-in-from-left-4 duration-300">
            <div className="game-card">
              <label className="block text-sm font-bold text-gray-400 mb-2 text-right">كود الغرفة</label>
              <input
                type="text"
                placeholder="أدخل الكود (مثلاً: AB12CD)"
                className="w-full text-3xl font-black bg-transparent border-none focus:outline-none placeholder:text-gray-200 uppercase"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              />
            </div>
            <button
              disabled={loading}
              onClick={handleJoin}
              className="btn-primary w-full"
            >
              دخول الغرفة
            </button>
            <button
              onClick={() => setView('main')}
              className="w-full py-4 text-gray-400 font-bold flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-5 h-5" />
              رجوع
            </button>
          </div>
        )}
      </div>

      <p className="mt-12 text-sm text-gray-300 font-medium tracking-widest flex items-center gap-2">
        <Globe className="w-4 h-4" />
        VERSION 1.0.1
      </p>
    </div>
  );
}
