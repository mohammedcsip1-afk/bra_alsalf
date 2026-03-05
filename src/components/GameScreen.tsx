import { useState, useEffect, useCallback } from 'react';
import { Clock, Eye, EyeOff, Users, Vote, Trophy, AlertCircle } from 'lucide-react';
import type { RoomData } from '../firebase';

interface GameScreenProps {
  playerId: string;
  roomData: RoomData;
  onMoveToVoting: () => void;
  onCastVote: (targetId: string) => void;
  onGuessWord: (guess: string) => void;
  onEndGame: () => void;
  onLeaveRoom: () => void;
}

export function GameScreen({
  playerId,
  roomData,
  onMoveToVoting,
  onCastVote,
  onGuessWord,
  onEndGame,
  onLeaveRoom
}: GameScreenProps) {
  const [showWord, setShowWord] = useState(false);
  const [timeLeft, setTimeLeft] = useState(roomData.timerDuration);
  const [guessInput, setGuessInput] = useState('');
  const [longPressTimer, setLongPressTimer] = useState<NodeJS.Timeout | null>(null);

  const players = Object.entries(roomData.players || {});
  const isOutPerson = roomData.outPersonId === playerId;
  const isHost = roomData.players?.[playerId]?.isHost ?? false;
  const hasVoted = roomData.players?.[playerId]?.hasVoted ?? false;

  // Timer logic
  useEffect(() => {
    if (roomData.status !== 'playing') return;
    
    const phaseStartTime = roomData.phaseStartTime;
    if (!phaseStartTime) return;

    const calculateTimeLeft = () => {
      const elapsed = Math.floor((Date.now() - phaseStartTime) / 1000);
      const remaining = Math.max(0, roomData.timerDuration - elapsed);
      setTimeLeft(remaining);
      return remaining;
    };

    calculateTimeLeft();
    const interval = setInterval(() => {
      const remaining = calculateTimeLeft();
      if (remaining <= 0 && roomData.gamePhase === 'question' && isHost) {
        onMoveToVoting();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [roomData.status, roomData.phaseStartTime, roomData.timerDuration, roomData.gamePhase, isHost, onMoveToVoting]);

  // Long press handlers for word reveal
  const handlePressStart = useCallback(() => {
    if (!isOutPerson && roomData.gamePhase === 'question') {
      const timer = setTimeout(() => {
        setShowWord(true);
      }, 800);
      setLongPressTimer(timer);
    }
  }, [isOutPerson, roomData.gamePhase]);

  const handlePressEnd = useCallback(() => {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      setLongPressTimer(null);
    }
    setShowWord(false);
  }, [longPressTimer]);

  // Handle vote
  const handleVote = (targetId: string) => {
    if (!hasVoted && targetId !== playerId) {
      onCastVote(targetId);
    }
  };

  // Handle guess submission
  const handleGuessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (guessInput.trim()) {
      onGuessWord(guessInput.trim());
    }
  };

  const getPhaseTitle = () => {
    switch (roomData.gamePhase) {
      case 'question':
        return 'مرحلة الأسئلة';
      case 'vote':
        return 'مرحلة التصويت';
      case 'reveal':
        return 'النتيجة';
      default:
        return '';
    }
  };

  const getPhaseIcon = () => {
    switch (roomData.gamePhase) {
      case 'question':
        return <Clock className="w-6 h-6" />;
      case 'vote':
        return <Vote className="w-6 h-6" />;
      case 'reveal':
        return <Trophy className="w-6 h-6" />;
      default:
        return null;
    }
  };

  // Question Phase
  if (roomData.gamePhase === 'question') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-700 p-4">
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Header */}
          <div className="bg-white/10 backdrop-blur-sm rounded-3xl p-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-white">
                {getPhaseIcon()}
                <h1 className="text-xl font-bold">{getPhaseTitle()}</h1>
              </div>
              <button
                onClick={onLeaveRoom}
                className="p-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
              >
                <AlertCircle className="w-5 h-5 text-white" />
              </button>
            </div>

            {/* Timer */}
            <div className={`flex items-center justify-center gap-2 p-4 rounded-2xl ${
              timeLeft <= 10 ? 'bg-red-500/30' : 'bg-white/20'
            }`}>
              <Clock className={`w-8 h-8 ${timeLeft <= 10 ? 'text-red-300' : 'text-white'}`} />
              <span className={`text-4xl font-bold ${timeLeft <= 10 ? 'text-red-300' : 'text-white'}`}>
                {timeLeft}
              </span>
            </div>

            {isHost && roomData.gamePhase === 'question' && (
              <button
                onClick={onMoveToVoting}
                className="w-full py-3 bg-white/20 hover:bg-white/30 text-white font-medium rounded-xl transition-colors"
              >
                الانتقال للتصويت
              </button>
            )}
          </div>

          {/* Word Card */}
          <div className="bg-white rounded-3xl p-8 space-y-4">
            {isOutPerson ? (
              <div className="text-center space-y-4">
                <div className="w-20 h-20 mx-auto bg-gradient-to-br from-amber-400 to-orange-500 rounded-full flex items-center justify-center">
                  <EyeOff className="w-10 h-10 text-white" />
                </div>
                <h2 className="text-2xl font-bold text-gray-800">أنت برة السالفة!</h2>
                <p className="text-gray-600">
                  حاول معرفة الكلمة السرية من خلال أسئلة اللاعبين
                </p>
              </div>
            ) : (
              <div className="text-center space-y-4">
                <div
                  className="w-full min-h-[200px] bg-gradient-to-br from-violet-100 to-indigo-100 rounded-2xl flex items-center justify-center cursor-pointer select-none"
                  onMouseDown={handlePressStart}
                  onMouseUp={handlePressEnd}
                  onMouseLeave={handlePressEnd}
                  onTouchStart={handlePressStart}
                  onTouchEnd={handlePressEnd}
                >
                  {showWord ? (
                    <div className="space-y-2">
                      <p className="text-sm text-violet-600">الكلمة السرية</p>
                      <p className="text-4xl font-bold text-violet-800">{roomData.secretWord}</p>
                      <p className="text-xs text-violet-500 mt-4">استمر بالضغط لإخفاء الكلمة</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Eye className="w-12 h-12 text-violet-400 mx-auto" />
                      <p className="text-violet-600 font-medium">اضغط مطولاً لإظهار الكلمة</p>
                    </div>
                  )}
                </div>
                <p className="text-sm text-gray-500">
                  ⚠️ لا تُظهر الكلمة لشخص "برة السالفة"
                </p>
              </div>
            )}
          </div>

          {/* Players Status */}
          <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4">
            <div className="flex items-center gap-2 text-white mb-3">
              <Users className="w-5 h-5" />
              <span className="font-medium">اللاعبون</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {players.map(([id, player]) => (
                <div
                  key={id}
                  className={`p-3 rounded-xl text-sm ${
                    id === playerId
                      ? 'bg-white/30 text-white'
                      : 'bg-white/10 text-white/80'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>{player.name}</span>
                    {id === roomData.outPersonId && (
                      <span className="text-xs bg-amber-500/30 px-2 py-1 rounded">
                        برة
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Voting Phase
  if (roomData.gamePhase === 'vote') {
    const voteCounts = roomData.voteCounts || {};
    const totalVotes = Object.values(voteCounts).reduce((a, b) => a + b, 0);

    return (
      <div className="min-h-screen bg-gradient-to-br from-amber-500 via-orange-500 to-red-500 p-4">
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Header */}
          <div className="bg-white/10 backdrop-blur-sm rounded-3xl p-4 space-y-4">
            <div className="flex items-center justify-center gap-2 text-white">
              {getPhaseIcon()}
              <h1 className="text-xl font-bold">{getPhaseTitle()}</h1>
            </div>

            <div className="text-center text-white/90">
              <p className="text-lg">صوّت من تعتقد أنه "برة السالفة"</p>
              {hasVoted && (
                <p className="text-sm mt-2 text-green-300">✓ تم تصويتك بنجاح</p>
              )}
            </div>
          </div>

          {/* Vote Options */}
          <div className="bg-white rounded-3xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-gray-800 text-center">
              اختر لاعباً للتصويت
            </h2>

            <div className="grid gap-3">
              {players.map(([id, player]) => {
                if (id === playerId) return null;
                
                const votes = voteCounts[id] || 0;
                const percentage = totalVotes > 0 ? (votes / totalVotes) * 100 : 0;

                return (
                  <button
                    key={id}
                    onClick={() => handleVote(id)}
                    disabled={hasVoted}
                    className={`relative p-4 rounded-xl transition-all ${
                      hasVoted
                        ? 'bg-gray-100'
                        : 'bg-gradient-to-r from-violet-50 to-indigo-50 hover:from-violet-100 hover:to-indigo-100 border-2 border-violet-200'
                    }`}
                  >
                    <div className="flex items-center justify-between relative z-10">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-violet-100 rounded-full flex items-center justify-center">
                          <span className="text-lg font-bold text-violet-600">
                            {player.name.charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <span className="font-medium text-gray-800">{player.name}</span>
                      </div>
                      {hasVoted && votes > 0 && (
                        <span className="px-3 py-1 bg-violet-500 text-white rounded-full text-sm font-bold">
                          {votes}
                        </span>
                      )}
                    </div>
                    
                    {hasVoted && percentage > 0 && (
                      <div
                        className="absolute inset-0 bg-violet-200 rounded-xl transition-all"
                        style={{ width: `${percentage}%`, opacity: 0.5 }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Vote Status */}
          <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4">
            <div className="flex items-center justify-between text-white">
              <span>عدد المصوتين</span>
              <span className="font-bold">
                {players.filter(([_, p]) => p.hasVoted).length} / {players.length}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Reveal Phase
  if (roomData.gamePhase === 'reveal') {
    const votedOutId = roomData.votedOutId;
    const votedOutPlayer = votedOutId ? roomData.players?.[votedOutId] : null;
    const isCorrectlyVoted = votedOutId === roomData.outPersonId;
    const voteCounts = roomData.voteCounts || {};

    return (
      <div className="min-h-screen bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-700 p-4">
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Header */}
          <div className="bg-white/10 backdrop-blur-sm rounded-3xl p-4">
            <div className="flex items-center justify-center gap-2 text-white">
              <Trophy className="w-6 h-6" />
              <h1 className="text-xl font-bold">النتيجة</h1>
            </div>
          </div>

          {/* Result Card */}
          <div className="bg-white rounded-3xl p-6 space-y-6">
            {/* Voted Out Person */}
            <div className="text-center space-y-4">
              <p className="text-gray-500">اللاعب الذي تم التصويت عليه</p>
              <div className="w-24 h-24 mx-auto bg-gradient-to-br from-violet-500 to-indigo-500 rounded-full flex items-center justify-center">
                <span className="text-4xl font-bold text-white">
                  {votedOutPlayer?.name.charAt(0).toUpperCase()}
                </span>
              </div>
              <h2 className="text-2xl font-bold text-gray-800">{votedOutPlayer?.name}</h2>
              
              {isCorrectlyVoted ? (
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-green-100 text-green-700 rounded-full">
                  <Trophy className="w-5 h-5" />
                  <span className="font-medium">تم تحديد برة السالفة!</span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-red-100 text-red-700 rounded-full">
                  <AlertCircle className="w-5 h-5" />
                  <span className="font-medium">خطأ! لم يكن برة السالفة</span>
                </div>
              )}
            </div>

            {/* Vote Distribution */}
            <div className="border-t pt-4">
              <h3 className="text-sm font-medium text-gray-500 mb-3 text-center">توزيع الأصوات</h3>
              <div className="space-y-2">
                {players.map(([id, player]) => {
                  const votes = voteCounts[id] || 0;
                  const totalVotes = Object.values(voteCounts).reduce((a, b) => a + b, 0) || 1;
                  const percentage = (votes / totalVotes) * 100;

                  return (
                    <div key={id} className="flex items-center gap-2">
                      <span className="text-sm text-gray-600 w-20 truncate">{player.name}</span>
                      <div className="flex-1 h-3 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all ${
                            id === roomData.outPersonId ? 'bg-green-500' : 'bg-violet-500'
                          }`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                      <span className="text-sm font-medium text-gray-600 w-8">{votes}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Secret Word Reveal */}
            <div className="border-t pt-4 text-center space-y-2">
              <p className="text-gray-500">الكلمة السرية كانت</p>
              <p className="text-3xl font-bold text-violet-600">{roomData.secretWord}</p>
            </div>

            {/* Out Person Guess */}
            {isCorrectlyVoted && isOutPerson && roomData.status !== 'finished' && (
              <div className="border-t pt-4 space-y-4">
                <div className="text-center">
                  <p className="text-gray-700 font-medium">
                    🎯 لديك فرصة لتخمين الكلمة والفوز!
                  </p>
                </div>
                <form onSubmit={handleGuessSubmit} className="space-y-3">
                  <input
                    type="text"
                    value={guessInput}
                    onChange={(e) => setGuessInput(e.target.value)}
                    placeholder="اكتب تخمينك..."
                    className="w-full px-4 py-3 rounded-xl border-2 border-violet-200 focus:border-violet-500 focus:outline-none text-center text-lg"
                    dir="rtl"
                    required
                  />
                  <button
                    type="submit"
                    className="w-full py-4 bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-bold rounded-xl hover:from-violet-700 hover:to-indigo-700 transition-all"
                  >
                    تقديم التخمين
                  </button>
                </form>
              </div>
            )}

            {/* End Game Button */}
            {(isHost || (isCorrectlyVoted && !isOutPerson)) && roomData.status !== 'finished' && (
              <button
                onClick={onEndGame}
                className="w-full py-4 bg-gray-100 text-gray-700 font-medium rounded-xl hover:bg-gray-200 transition-all"
              >
                {isCorrectlyVoted && isOutPerson ? 'تخطي التخمين' : 'إنهاء الجولة'}
              </button>
            )}
          </div>

          {/* Winner Announcement */}
          {roomData.status === 'finished' && (
            <div className={`rounded-3xl p-6 text-center space-y-4 ${
              roomData.outPersonGuessed
                ? 'bg-gradient-to-br from-amber-400 to-orange-500'
                : 'bg-gradient-to-br from-green-400 to-emerald-500'
            }`}>
              <Trophy className="w-16 h-16 text-white mx-auto" />
              <h2 className="text-2xl font-bold text-white">
                {roomData.outPersonGuessed
                  ? '🎉 برة السالفة فاز!'
                  : '🎊 اللاعبون داخل السالفة فازوا!'}
              </h2>
              {roomData.outPersonGuessed && (
                <p className="text-white/90">
                  تخمين صحيح: {roomData.guessedWord}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return null;
}
