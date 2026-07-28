import { useState, useEffect, useRef } from 'react';
import { useLiveQuery, getTodayStr } from '@/hooks/use-store';
import { getDB } from '@/lib/db';
import { savePomodoroSession } from '@/lib/actions';
import { Play, Pause, Square, SkipForward } from 'lucide-react';
import { format } from 'date-fns';

type TimerMode = 'work' | 'short-break' | 'long-break';

export default function Pomodoro() {
  const settings = useLiveQuery(async () => {
    const db = await getDB();
    return await db.get('settings', 'main');
  }, []);

  const todayStr = getTodayStr();
  const todaySessions = useLiveQuery(async () => {
    const db = await getDB();
    return await db.getAllFromIndex('pomodoroSessions', 'by-date', todayStr);
  }, [todayStr]);

  const [mode, setMode] = useState<TimerMode>('work');
  const [isRunning, setIsRunning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [intervalsCompleted, setIntervalsCompleted] = useState(0);
  
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const endTimeRef = useRef<number | null>(null);

  // Initialize time when settings load
  useEffect(() => {
    if (settings && !isRunning && timeLeft === 25 * 60 && mode === 'work') {
      setTimeLeft(settings.pomodoroSettings.workMinutes * 60);
    }
  }, [settings, isRunning, mode, timeLeft]);

  // Audio Context for beep
  const playBeep = () => {
    if (!settings?.pomodoroSettings.soundEnabled) return;
    try {
      const ctx = new window.AudioContext();
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    } catch (e) {
      console.error(e);
    }
  };

  const handleComplete = async () => {
    playBeep();
    if (settings?.pomodoroSettings.hapticEnabled && navigator.vibrate) {
      navigator.vibrate([200, 100, 200]);
    }

    if (mode === 'work') {
      const newIntervals = intervalsCompleted + 1;
      setIntervalsCompleted(newIntervals);
      
      // Save session
      await savePomodoroSession({
        date: todayStr,
        completedWorkIntervals: 1,
        totalFocusMinutes: settings?.pomodoroSettings.workMinutes || 25,
      });

      // Switch to break
      const needsLongBreak = newIntervals % (settings?.pomodoroSettings.intervalsBeforeLongBreak || 4) === 0;
      const nextMode = needsLongBreak ? 'long-break' : 'short-break';
      setMode(nextMode);
      
      const breakMins = needsLongBreak ? 
        (settings?.pomodoroSettings.longBreakMinutes || 15) : 
        (settings?.pomodoroSettings.shortBreakMinutes || 5);
      
      setTimeLeft(breakMins * 60);
      setIsRunning(settings?.pomodoroSettings.autoStartBreaks || false);
    } else {
      // Break is over, back to work
      setMode('work');
      setTimeLeft((settings?.pomodoroSettings.workMinutes || 25) * 60);
      setIsRunning(settings?.pomodoroSettings.autoStartWork || false);
    }
  };

  useEffect(() => {
    if (isRunning) {
      if (!endTimeRef.current) {
        endTimeRef.current = Date.now() + timeLeft * 1000;
      }
      
      timerRef.current = setInterval(() => {
        const remaining = Math.round((endTimeRef.current! - Date.now()) / 1000);
        if (remaining <= 0) {
          clearInterval(timerRef.current!);
          endTimeRef.current = null;
          setTimeLeft(0);
          handleComplete();
        } else {
          setTimeLeft(remaining);
        }
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      endTimeRef.current = null;
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRunning, timeLeft, mode, intervalsCompleted, settings]);

  // Handle visibility change (backgrounding)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isRunning && endTimeRef.current) {
        const remaining = Math.round((endTimeRef.current - Date.now()) / 1000);
        if (remaining <= 0) {
          // It finished while in background
          setIsRunning(false);
          endTimeRef.current = null;
          setTimeLeft(0);
          handleComplete(); // this might double-trigger if timer also fired, but usually timer is throttled
        } else {
          setTimeLeft(remaining);
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isRunning]);

  if (!settings || !todaySessions) return null;

  const toggleTimer = () => setIsRunning(!isRunning);
  
  const resetTimer = () => {
    setIsRunning(false);
    endTimeRef.current = null;
    let mins = 25;
    if (mode === 'work') mins = settings.pomodoroSettings.workMinutes;
    else if (mode === 'short-break') mins = settings.pomodoroSettings.shortBreakMinutes;
    else mins = settings.pomodoroSettings.longBreakMinutes;
    setTimeLeft(mins * 60);
  };

  const skipTimer = () => {
    setIsRunning(false);
    endTimeRef.current = null;
    setTimeLeft(0);
    handleComplete();
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const getTotalDuration = () => {
    if (mode === 'work') return settings.pomodoroSettings.workMinutes * 60;
    if (mode === 'short-break') return settings.pomodoroSettings.shortBreakMinutes * 60;
    return settings.pomodoroSettings.longBreakMinutes * 60;
  };

  const progress = 1 - (timeLeft / getTotalDuration());

  const todayIntervals = todaySessions.reduce((acc, s) => acc + s.completedWorkIntervals, 0);
  const todayFocus = todaySessions.reduce((acc, s) => acc + s.totalFocusMinutes, 0);

  return (
    <div className="flex flex-col h-full py-8 items-center justify-center gap-12">
      {/* Label */}
      <div className="text-muted-foreground tracking-[0.2em] uppercase font-bold text-sm">
        {mode === 'work' ? 'Focus Session' : mode === 'short-break' ? 'Short Break' : 'Long Break'}
      </div>

      {/* Timer Display */}
      <div className="relative w-64 h-64 flex items-center justify-center">
        {/* Progress Ring */}
        <svg className="absolute inset-0 w-full h-full -rotate-90 transform" viewBox="0 0 100 100">
          <circle 
            cx="50" cy="50" r="48" 
            className="stroke-muted" 
            strokeWidth="2" 
            fill="none" 
          />
          <circle 
            cx="50" cy="50" r="48" 
            className="stroke-foreground transition-all duration-1000 ease-linear" 
            strokeWidth="4" 
            fill="none" 
            strokeDasharray="301.59" 
            strokeDashoffset={301.59 * (1 - progress)}
            strokeLinecap="round"
          />
        </svg>

        <div className="text-6xl font-bold tracking-tighter tabular-nums text-foreground z-10">
          {formatTime(timeLeft)}
        </div>
      </div>

      {/* Dots */}
      <div className="flex gap-2">
        {Array.from({ length: settings.pomodoroSettings.intervalsBeforeLongBreak }).map((_, i) => (
          <div 
            key={i} 
            className={`w-2.5 h-2.5 rounded-full ${i < (intervalsCompleted % settings.pomodoroSettings.intervalsBeforeLongBreak) ? 'bg-foreground' : 'bg-muted'}`} 
          />
        ))}
      </div>

      {/* Controls */}
      <div className="flex items-center gap-6">
        <button onClick={resetTimer} className="p-3 text-muted-foreground hover:text-foreground transition-colors active:scale-90">
          <Square className="w-6 h-6 fill-current" />
        </button>
        
        <button 
          onClick={toggleTimer} 
          className="w-20 h-20 rounded-full bg-foreground text-background flex items-center justify-center active:scale-95 transition-transform shadow-lg"
        >
          {isRunning ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current ml-1" />}
        </button>
        
        <button onClick={skipTimer} className="p-3 text-muted-foreground hover:text-foreground transition-colors active:scale-90">
          <SkipForward className="w-6 h-6" />
        </button>
      </div>

      {/* Summary */}
      <div className="mt-8 text-center border border-border rounded-xl p-4 w-full max-w-xs bg-card">
        <div className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Today</div>
        <div className="grid grid-cols-2 gap-4 divide-x divide-border">
          <div>
            <div className="text-2xl font-bold text-foreground">{todayIntervals}</div>
            <div className="text-xs text-muted-foreground mt-1">Sessions</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-foreground">{todayFocus}</div>
            <div className="text-xs text-muted-foreground mt-1">Minutes</div>
          </div>
        </div>
      </div>
    </div>
  );
}
