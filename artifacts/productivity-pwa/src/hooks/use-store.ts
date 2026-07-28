import { useEffect, useState, useCallback, useRef } from 'react';
import { 
  getDB, 
  LifeArea, 
  Activity, 
  TapRecord, 
  PomodoroSession, 
  Todo, 
  AppSettings,
  initDB 
} from '@/lib/db';
import { format } from 'date-fns';

export function useDataStore() {
  const [isReady, setIsReady] = useState(false);
  const dbRef = useRef<any>(null);

  useEffect(() => {
    initDB().then(async () => {
      dbRef.current = await getDB();
      setIsReady(true);
    });
  }, []);

  return { isReady, db: dbRef.current };
}

// Custom hook to subscribe to DB changes (pseudo-reactive for simple app)
// In a more complex app we'd use something like RxJS or sync engines,
// but here we can just trigger refetches using an event target
export const dbEvents = new EventTarget();

export function useLiveQuery<T>(queryFn: () => Promise<T>, deps: any[] = []): T | undefined {
  const [data, setData] = useState<T>();
  const [isReady] = useState(true);

  const fetch = useCallback(async () => {
    if (!getDB()) return; // check if ready
    try {
      const result = await queryFn();
      setData(result);
    } catch (err) {
      console.error(err);
    }
  }, deps);

  useEffect(() => {
    fetch();
    const handler = () => fetch();
    dbEvents.addEventListener('update', handler);
    return () => dbEvents.removeEventListener('update', handler);
  }, [fetch]);

  return data;
}

export function triggerDbUpdate() {
  dbEvents.dispatchEvent(new Event('update'));
}

// Helpers for specific data
export const getTodayStr = () => format(new Date(), 'yyyy-MM-dd');
