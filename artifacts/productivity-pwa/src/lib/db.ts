import { openDB, DBSchema, IDBPDatabase } from 'idb';

export interface LifeArea {
  id: string;
  name: string;
  order: number;
  createdAt: number;
}

export interface Activity {
  id: string;
  areaId: string;
  name: string;
  order: number;
  createdAt: number;
}

export interface TapRecord {
  id: string;
  activityId: string;
  areaId: string;
  date: string; // "YYYY-MM-DD"
  count: number;
}

export interface PomodoroSettings {
  workMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  intervalsBeforeLongBreak: number;
  plannedCycles: number;
  autoStartBreaks: boolean;
  autoStartWork: boolean;
  soundEnabled: boolean;
  hapticEnabled: boolean;
  notificationsEnabled: boolean;
  keepScreenAwake: boolean;
}

export interface PomodoroSession {
  id: string;
  date: string;
  completedWorkIntervals: number;
  totalFocusMinutes: number;
  label?: string;
}

export interface Todo {
  id: string;
  title: string;
  note?: string;
  priority: 'none' | 'low' | 'medium' | 'high';
  dueDate?: string;
  completed: boolean;
  completedAt?: number;
  createdAt: number;
  recurring?: {
    type: 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'custom';
    customDays?: number[];
  };
  parentId?: string;
}

export interface AppSettings {
  hapticEnabled: boolean;
  tapAnimationsEnabled: boolean;
  showAreaTotals: boolean;
  showDailyTotal: boolean;
  confirmBeforeDelete: boolean;
  defaultTodoView: 'today' | 'upcoming' | 'all' | 'completed';
  defaultPriority: 'none' | 'low' | 'medium' | 'high';
  showCompletedTodos: boolean;
  weekStartsMonday: boolean;
  pomodoroSettings: PomodoroSettings;
}

interface FocusDB extends DBSchema {
  lifeAreas: {
    key: string;
    value: LifeArea;
  };
  activities: {
    key: string;
    value: Activity;
    indexes: { 'by-area': string };
  };
  tapRecords: {
    key: string;
    value: TapRecord;
    indexes: {
      'by-date': string;
      'by-activity': string;
      'by-activity-date': [string, string];
    };
  };
  pomodoroSessions: {
    key: string;
    value: PomodoroSession;
    indexes: { 'by-date': string };
  };
  todos: {
    key: string;
    value: Todo;
    indexes: { 'by-dueDate': string; 'by-priority': string };
  };
  settings: {
    key: string;
    value: AppSettings;
  };
}

let dbPromise: Promise<IDBPDatabase<FocusDB>>;

export const getDB = () => {
  if (!dbPromise) {
    dbPromise = openDB<FocusDB>('focus-pwa', 1, {
      upgrade(db) {
        db.createObjectStore('lifeAreas', { keyPath: 'id' });
        
        const activityStore = db.createObjectStore('activities', { keyPath: 'id' });
        activityStore.createIndex('by-area', 'areaId');
        
        const tapStore = db.createObjectStore('tapRecords', { keyPath: 'id' });
        tapStore.createIndex('by-date', 'date');
        tapStore.createIndex('by-activity', 'activityId');
        tapStore.createIndex('by-activity-date', ['activityId', 'date']);
        
        const pomodoroStore = db.createObjectStore('pomodoroSessions', { keyPath: 'id' });
        pomodoroStore.createIndex('by-date', 'date');
        
        const todoStore = db.createObjectStore('todos', { keyPath: 'id' });
        todoStore.createIndex('by-dueDate', 'dueDate');
        todoStore.createIndex('by-priority', 'priority');
        
        db.createObjectStore('settings', { keyPath: 'id' });
      },
    });
  }
  return dbPromise;
};

export const defaultSettings: AppSettings = {
  hapticEnabled: true,
  tapAnimationsEnabled: true,
  showAreaTotals: true,
  showDailyTotal: true,
  confirmBeforeDelete: true,
  defaultTodoView: 'today',
  defaultPriority: 'none',
  showCompletedTodos: true,
  weekStartsMonday: true,
  pomodoroSettings: {
    workMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    intervalsBeforeLongBreak: 4,
    plannedCycles: 0,
    autoStartBreaks: false,
    autoStartWork: false,
    soundEnabled: true,
    hapticEnabled: true,
    notificationsEnabled: false,
    keepScreenAwake: true,
  }
};

export async function initDB() {
  const db = await getDB();
  
  // Seed settings if missing
  const settings = await db.get('settings', 'main');
  if (!settings) {
    await db.put('settings', { id: 'main', ...defaultSettings } as any);
  }

  // Seed default areas/activities if empty
  const areas = await db.getAll('lifeAreas');
  if (areas.length === 0) {
    const defaultAreas = [
      { name: 'Money', activities: ['Budget', 'Financial planning', 'Saving'] },
      { name: 'Future', activities: ['Long-term planning', 'Skill development', 'Research'] },
      { name: 'Business', activities: ['Product development', 'Marketing', 'Administration'] },
      { name: 'Education', activities: ['Mathematics', 'School', 'Reading', 'German'] }
    ];

    let areaOrder = 0;
    for (const area of defaultAreas) {
      const areaId = crypto.randomUUID();
      await db.put('lifeAreas', {
        id: areaId,
        name: area.name,
        order: areaOrder++,
        createdAt: Date.now()
      });

      let activityOrder = 0;
      for (const actName of area.activities) {
        await db.put('activities', {
          id: crypto.randomUUID(),
          areaId,
          name: actName,
          order: activityOrder++,
          createdAt: Date.now()
        });
      }
    }
  }
}
