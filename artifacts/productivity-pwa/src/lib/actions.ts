import { getDB } from '@/lib/db';
import { triggerDbUpdate } from '@/hooks/use-store';

export async function addTap(activityId: string, areaId: string, date: string) {
  const db = await getDB();
  const id = `${activityId}-${date}`;
  const existing = await db.get('tapRecords', id);
  
  if (existing) {
    await db.put('tapRecords', { ...existing, count: existing.count + 1 });
  } else {
    await db.put('tapRecords', {
      id,
      activityId,
      areaId,
      date,
      count: 1
    });
  }
  triggerDbUpdate();
}

export async function decrementTap(activityId: string, date: string) {
  const db = await getDB();
  const id = `${activityId}-${date}`;
  const existing = await db.get('tapRecords', id);
  
  if (existing && existing.count > 0) {
    await db.put('tapRecords', { ...existing, count: existing.count - 1 });
    triggerDbUpdate();
  }
}

export async function updateLifeArea(id: string, name: string) {
  const db = await getDB();
  const area = await db.get('lifeAreas', id);
  if (area) {
    await db.put('lifeAreas', { ...area, name });
    triggerDbUpdate();
  }
}

export async function deleteLifeArea(id: string) {
  const db = await getDB();
  await db.delete('lifeAreas', id);
  // Also delete associated activities
  const activities = await db.getAllFromIndex('activities', 'by-area', id);
  for (const act of activities) {
    await db.delete('activities', act.id);
  }
  triggerDbUpdate();
}

export async function addActivity(areaId: string, name: string) {
  const db = await getDB();
  const activities = await db.getAllFromIndex('activities', 'by-area', areaId);
  const order = activities.length > 0 ? Math.max(...activities.map(a => a.order)) + 1 : 0;
  
  await db.put('activities', {
    id: crypto.randomUUID(),
    areaId,
    name,
    order,
    createdAt: Date.now()
  });
  triggerDbUpdate();
}

export async function savePomodoroSession(sessionData: any) {
  const db = await getDB();
  await db.put('pomodoroSessions', {
    id: crypto.randomUUID(),
    ...sessionData
  });
  triggerDbUpdate();
}

export async function saveTodo(todoData: any) {
  const db = await getDB();
  await db.put('todos', {
    ...todoData,
    id: todoData.id || crypto.randomUUID(),
    createdAt: todoData.createdAt || Date.now()
  });
  triggerDbUpdate();
}

export async function deleteTodo(id: string) {
  const db = await getDB();
  await db.delete('todos', id);
  triggerDbUpdate();
}

export async function updateSettings(updates: any) {
  const db = await getDB();
  const existing = await db.get('settings', 'main') || {};
  await db.put('settings', { id: 'main', ...existing, ...updates });
  triggerDbUpdate();
}
