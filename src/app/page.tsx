'use client';

import { useState, useEffect } from 'react';
import { db, RoomData } from '@/lib/firebase';
import { ref, onValue, off } from 'firebase/database';
import { HomeScreen } from '@/components/HomeScreen';
import { LobbyScreen } from '@/components/LobbyScreen';
import { GameView } from '@/components/GameView';
import { Loader2 } from 'lucide-react';

export default function Home() {
    const [roomId, setRoomId] = useState<string | null>(null);
    const [playerId, setPlayerId] = useState<string | null>(null);
    const [roomData, setRoomData] = useState<RoomData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Initialize player ID from localStorage
    useEffect(() => {
        let id = localStorage.getItem('barat_player_id');
        if (!id) {
            id = 'p_' + Math.random().toString(36).substring(2, 9);
            localStorage.setItem('barat_player_id', id);
        }
        setPlayerId(id);

        // Re-hydration: if there's a saved room, try to load it
        const savedRoomId = localStorage.getItem('barat_room_id');
        if (savedRoomId) {
            setRoomId(savedRoomId);
        }

        setLoading(false);
    }, []);

    // Listen for room changes
    useEffect(() => {
        if (!roomId) {
            setRoomData(null);
            return;
        }

        const roomRef = ref(db, `rooms/${roomId}`);
        const handleData = (snapshot: any) => {
            const data = snapshot.val();
            if (data) {
                setRoomData(data);
                // If player is no longer in the room, they were disconnected/removed
                if (playerId && data.players && !data.players[playerId]) {
                    // Only clear if we were already in the room once or if it's not waiting
                    // Actually, if they are re-hydrating, they might not be in the list yet
                    // if they refreshed and onDisconnect removed them.
                    // In that case, we should probably try to re-join them automatically?
                    // For now, let's keep it simple.
                }
            } else {
                setRoomId(null);
                setRoomData(null);
                localStorage.removeItem('barat_room_id');
                setError("تم حذف الغرفة أو أنها غير موجودة");
            }
        };

        onValue(roomRef, handleData);
        return () => off(roomRef, 'value', handleData);
    }, [roomId, playerId]);

    if (loading) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
                <Loader2 className="w-12 h-12 text-game-purple animate-spin mb-4" />
                <p className="text-gray-600 font-medium font-arabic">جاري التحميل...</p>
            </div>
        );
    }

    // Handle error toast
    const showError = (msg: string) => {
        setError(msg);
        setTimeout(() => setError(null), 3000);
    };

    return (
        <main className="min-h-screen max-w-lg mx-auto p-4 md:p-6 bg-[#f8f9fa] relative overflow-hidden">
            {/* Background Decorations */}
            <div className="fixed top-[-10%] right-[-10%] w-64 h-64 bg-game-purple/5 rounded-full blur-3xl -z-10" />
            <div className="fixed bottom-[-10%] left-[-10%] w-64 h-64 bg-game-yellow/5 rounded-full blur-3xl -z-10" />

            {error && (
                <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-red-500 text-white px-6 py-3 rounded-full shadow-2xl animate-bounce-subtle">
                    {error}
                </div>
            )}

            {!roomId && (
                <HomeScreen
                    playerId={playerId!}
                    onJoined={(id) => setRoomId(id)}
                    onError={showError}
                />
            )}

            {roomId && roomData && roomData.status === 'waiting' && (
                <LobbyScreen
                    roomId={roomId}
                    playerId={playerId!}
                    roomData={roomData}
                    onLeave={() => setRoomId(null)}
                    onError={showError}
                />
            )}

            {roomId && roomData && roomData.status !== 'waiting' && (
                <GameView
                    roomId={roomId}
                    playerId={playerId!}
                    roomData={roomData}
                    onExit={() => setRoomId(null)}
                />
            )}
        </main>
    );
}
