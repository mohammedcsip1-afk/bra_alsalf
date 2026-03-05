import { initializeApp, getApps } from 'firebase/app';
import {
    getDatabase,
    ref,
    set,
    update,
    get,
    onDisconnect
} from 'firebase/database';
import wordsData from '@/data/words.json';

// Firebase configuration
// IMPORTANT: Replace with actual config from Firebase Console
const firebaseConfig = {
    apiKey: "AIzaSyC0ShKCIsiFSuTmS5W1ls4qxf08PkvsAh8",
    authDomain: "bra-alsalf.firebaseapp.com",
    projectId: "bra-alsalf",
    databaseURL: "https://bra-alsalf-default-rtdb.europe-west1.firebasedatabase.app/",
    storageBucket: "bra-alsalf.firebasestorage.app",
    messagingSenderId: "350520853799",
    appId: "1:350520853799:web:6f052a0069625d24e19502",
    measurementId: "G-YLCNB6QEGJ"
};
// Initialize Firebase
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const db = getDatabase(app);
console.log("Firebase Database Instance Created with URL:", firebaseConfig.databaseURL);

// Word categories from JSON
export const wordCategories: Record<string, string[]> = wordsData;


// Types
export interface Player {
    id: string;
    name: string;
    isHost: boolean;
    role: 'inside' | 'outside' | null;
    secretWord: string | null;
    hasVoted: boolean;
    voteTarget: string | null;
    score: number;
    avatar: string; // New: Emoji or icon name
    color: string;  // New: Tailind color class
}

const AVATARS = ['🦁', '🦊', '🐨', '🐼', '🐯', '🐸', '🐙', '🦖', '🦄', '🐝', '🦉', '🐱', '🐶', '🐰'];
const COLORS = [
    'bg-red-500', 'bg-blue-500', 'bg-green-500', 'bg-yellow-500',
    'bg-purple-500', 'bg-pink-500', 'bg-indigo-500', 'bg-orange-500',
    'bg-teal-500', 'bg-cyan-500'
];

const getRandomPlayerProps = () => ({
    avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)],
    color: COLORS[Math.floor(Math.random() * COLORS.length)]
});

export interface RoomData {
    id: string;
    players: Record<string, Player>;
    status: 'waiting' | 'playing' | 'voting' | 'finished';
    category: string | null;
    secretWord: string | null;
    outPersonId: string | null;
    timerDuration: number;
    gamePhase: 'question' | 'vote' | 'reveal' | null;
    createdAt: number;
    hostId: string;
    phaseStartTime: number | null;
    votedOutId: string | null;
    winner: 'players' | 'outside' | null;
    voteRound: number; // New: To track tie rounds (1 or 2)
    isTie: boolean;     // New: To show tie state
}

// Helpers
export const generateRoomId = () => Math.random().toString(36).substring(2, 8).toUpperCase();

const withTimeout = (promise: Promise<any>, ms: number) => {
    return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error("Firebase request timed out. Check your internet or Database URL.")), ms))
    ]);
};

export const createRoom = async (playerId: string, playerName: string, timerDuration: number) => {
    try {
        const roomId = generateRoomId();
        const roomRef = ref(db, `rooms/${roomId}`);

        const playerProps = getRandomPlayerProps();
        const initialData: Partial<RoomData> = {
            id: roomId,
            status: 'waiting',
            timerDuration,
            hostId: playerId,
            createdAt: Date.now() as any,
            players: {
                [playerId]: {
                    id: playerId,
                    name: playerName,
                    isHost: true,
                    role: null,
                    secretWord: null,
                    hasVoted: false,
                    voteTarget: null,
                    score: 0,
                    ...playerProps
                }
            }
        };

        console.log("Attempting to create room:", roomId);
        await withTimeout(set(roomRef, initialData), 7000);
        console.log("Room created successfully!");

        // Setup disconnect cleanup (Only individual players, don't delete the whole room)
        const playerRef = ref(db, `rooms/${roomId}/players/${playerId}`);
        onDisconnect(playerRef).remove();

        return roomId;
    } catch (error) {
        console.error("Create Room Error Details:", error);
        throw error;
    }
};

export const joinRoom = async (roomId: string, playerId: string, playerName: string) => {
    const roomRef = ref(db, `rooms/${roomId}`);
    const snapshot = await get(roomRef);

    if (!snapshot.exists()) throw new Error('الغرفة غير موجودة');

    const roomData = snapshot.val() as RoomData;
    if (roomData.status !== 'waiting') throw new Error('اللعبة بدأت بالفعل');
    if (Object.keys(roomData.players || {}).length >= 10) throw new Error('الغرفة ممتلئة');

    const playerRef = ref(db, `rooms/${roomId}/players/${playerId}`);
    const playerProps = getRandomPlayerProps();
    const playerData: Player = {
        id: playerId,
        name: playerName,
        isHost: false,
        role: null,
        secretWord: null,
        hasVoted: false,
        voteTarget: null,
        score: 0,
        ...playerProps
    };

    await set(playerRef, playerData);

    // Clean up player on disconnect (only if not host)
    onDisconnect(playerRef).remove();

    return true;
};

export const startGame = async (roomId: string, selectedCategory: string) => {
    const roomRef = ref(db, `rooms/${roomId}`);
    const snapshot = await get(roomRef);
    const roomData = snapshot.val() as RoomData;
    const players = Object.values(roomData.players);

    if (players.length < 3) throw new Error('يجب وجود 3 لاعبين على الأقل');

    // Select the word from the chosen category
    const words = wordCategories[selectedCategory];
    if (!words) throw new Error('القسم غير موجود');
    const secretWord = words[Math.floor(Math.random() * words.length)];

    const outPersonIndex = Math.floor(Math.random() * players.length);
    const outPersonId = players[outPersonIndex].id;

    const updates: any = {
        status: 'playing',
        gamePhase: 'question',
        category: selectedCategory,
        secretWord: secretWord,
        outPersonId: outPersonId,
        phaseStartTime: Date.now(),
        votedOutId: null,
        winner: null,
        voteRound: 1,
        isTie: false
    };

    // Reset player states for the new game
    players.forEach(p => {
        updates[`players/${p.id}/role`] = p.id === outPersonId ? 'outside' : 'inside';
        updates[`players/${p.id}/hasVoted`] = false;
        updates[`players/${p.id}/voteTarget`] = null;
        updates[`players/${p.id}/secretWord`] = p.id === outPersonId ? null : secretWord;
    });

    await update(roomRef, updates);
};

export { db };
