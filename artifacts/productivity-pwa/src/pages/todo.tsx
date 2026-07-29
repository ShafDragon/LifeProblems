import { useState } from 'react';
import { useLiveQuery } from '@/hooks/use-store';
import { getDB, defaultSettings } from '@/lib/db';
import { saveTodo, deleteTodo } from '@/lib/actions';
import { Check, Calendar, Plus, Trash2, ChevronDown } from 'lucide-react';
import { format, isPast, isToday, isTomorrow } from 'date-fns';
import { Input } from '@/components/ui/input';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';

export default function TodoPage() {
  const todos = useLiveQuery(async () => {
    const db = await getDB();
    const all = await db.getAll('todos');
    return all.sort((a, b) => b.createdAt - a.createdAt);
  }, []);

  const settings = useLiveQuery(async () => {
    const db = await getDB();
    return (await db.get('settings', 'main')) || defaultSettings;
  }, []);

  const [newTask, setNewTask] = useState('');
  const [activeTab, setActiveTab] = useState('today');
  const [completedExpanded, setCompletedExpanded] = useState(true);

  if (!todos || !settings) return null;

  const showCompletedTodos: boolean = settings.showCompletedTodos ?? true;

  const handleAdd = async () => {
    if (!newTask.trim()) return;
    await saveTodo({
      title: newTask.trim(),
      priority: 'none',
      completed: false,
      dueDate: activeTab === 'today' ? format(new Date(), 'yyyy-MM-dd') : undefined,
    });
    setNewTask('');
  };

  const handleToggle = async (todo: any) => {
    await saveTodo({
      ...todo,
      completed: !todo.completed,
      completedAt: !todo.completed ? Date.now() : undefined,
    });
  };

  const todayStr = format(new Date(), 'yyyy-MM-dd');

  // Active (non-completed) todos for a given tab
  const getActiveTodos = (tab: string) => {
    return todos.filter(t => {
      if (t.completed) return false;
      if (tab === 'today') return !t.dueDate || t.dueDate <= todayStr;
      if (tab === 'upcoming') return t.dueDate && t.dueDate > todayStr;
      if (tab === 'all') return true;
      return false;
    });
  };

  // Completed todos relevant to the current tab
  const getCompletedTodos = (tab: string) => {
    if (tab === 'upcoming') return [];
    return todos.filter(t => {
      if (!t.completed) return false;
      if (tab === 'today') return !t.dueDate || t.dueDate <= todayStr;
      // 'all' — everything completed
      return true;
    });
  };

  const allCompleted = todos.filter(t => t.completed);

  return (
    <div className="flex flex-col gap-6 py-4">
      {/* Quick Entry */}
      <div className="relative">
        <Input
          value={newTask}
          onChange={e => setNewTask(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleAdd()}
          placeholder="Add a task..."
          className="h-14 pl-4 pr-12 text-lg rounded-xl bg-card border-card-border"
        />
        <button
          onClick={handleAdd}
          className="absolute right-2 top-2 bottom-2 aspect-square flex items-center justify-center bg-secondary rounded-lg text-foreground active:scale-95 transition-transform"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4 bg-card h-10 p-1 mb-4 rounded-lg">
          <TabsTrigger value="today" className="rounded-md data-[state=active]:bg-secondary">Today</TabsTrigger>
          <TabsTrigger value="upcoming" className="rounded-md data-[state=active]:bg-secondary">Upcoming</TabsTrigger>
          <TabsTrigger value="all" className="rounded-md data-[state=active]:bg-secondary">All</TabsTrigger>
          <TabsTrigger value="completed" className="rounded-md data-[state=active]:bg-secondary">Done</TabsTrigger>
        </TabsList>

        {activeTab === 'completed' ? (
          /* Dedicated completed tab — always shows all completed */
          <div className="flex flex-col gap-2">
            {allCompleted.length === 0 ? (
              <EmptyState message="No completed tasks yet." />
            ) : (
              allCompleted.map(todo => (
                <TodoRow key={todo.id} todo={todo} onToggle={() => handleToggle(todo)} />
              ))
            )}
          </div>
        ) : (
          /* Today / Upcoming / All — active list + optional completed section */
          <div className="flex flex-col gap-2">
            {(() => {
              const active = getActiveTodos(activeTab);
              const completed = showCompletedTodos ? getCompletedTodos(activeTab) : [];

              if (active.length === 0 && completed.length === 0) {
                return <EmptyState message="No tasks here." />;
              }

              return (
                <>
                  {active.map(todo => (
                    <TodoRow key={todo.id} todo={todo} onToggle={() => handleToggle(todo)} />
                  ))}

                  {showCompletedTodos && completed.length > 0 && (
                    <div className="mt-3">
                      <button
                        onClick={() => setCompletedExpanded(v => !v)}
                        className="flex items-center gap-1.5 py-2 w-full text-left text-xs font-semibold tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${completedExpanded ? '' : '-rotate-90'}`}
                        />
                        Completed ({completed.length})
                      </button>

                      {completedExpanded && (
                        <div className="flex flex-col gap-2 mt-1">
                          {completed.map(todo => (
                            <TodoRow key={todo.id} todo={todo} onToggle={() => handleToggle(todo)} />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        )}
      </Tabs>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="py-12 text-center text-muted-foreground text-sm">{message}</div>
  );
}

function TodoRow({ todo, onToggle }: { todo: any; onToggle: () => void }) {
  const [detailOpen, setDetailOpen] = useState(false);

  let dueLabel = '';
  let isOverdue = false;
  if (todo.dueDate) {
    if (todo.dueDate === format(new Date(), 'yyyy-MM-dd')) {
      dueLabel = 'Today';
    } else {
      const d = new Date(todo.dueDate + 'T00:00:00');
      if (isTomorrow(d)) dueLabel = 'Tomorrow';
      else dueLabel = format(d, 'MMM d');
      if (isPast(d) && !isToday(d)) isOverdue = true;
    }
  }

  const priorityStyles: Record<string, string> = {
    none: '',
    low: 'border-l-[3px] border-l-muted',
    medium: 'border-l-[3px] border-l-secondary-foreground font-medium',
    high: 'border-l-[4px] border-l-foreground font-bold',
  };

  return (
    <>
      <div
        className={`flex items-center gap-3 p-3 bg-card rounded-xl border border-transparent active:bg-secondary/50 transition-colors ${priorityStyles[todo.priority] || ''} ${todo.completed ? 'opacity-60' : ''}`}
      >
        <button
          onClick={onToggle}
          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors shrink-0 ${
            todo.completed
              ? 'bg-foreground border-foreground text-background'
              : 'border-muted-foreground hover:border-foreground'
          }`}
        >
          {todo.completed && <Check className="w-3.5 h-3.5 stroke-[3px]" />}
        </button>

        <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setDetailOpen(true)}>
          <div className={`text-[15px] truncate ${todo.completed ? 'text-muted-foreground line-through' : ''}`}>
            {todo.title}
          </div>
          {todo.note && (
            <div className="text-xs text-muted-foreground truncate mt-0.5">{todo.note}</div>
          )}
        </div>

        {dueLabel && (
          <div
            className={`flex items-center gap-1 text-[11px] px-2 py-1 rounded-full shrink-0 ${
              isOverdue && !todo.completed
                ? 'bg-destructive text-destructive-foreground'
                : 'bg-secondary text-secondary-foreground'
            }`}
          >
            <Calendar className="w-3 h-3" />
            {dueLabel}
          </div>
        )}
      </div>

      <Drawer open={detailOpen} onOpenChange={setDetailOpen}>
        <DrawerContent className="bg-card border-t border-card-border p-4 pb-safe">
          <DrawerHeader className="px-0 pt-0 text-left">
            <DrawerTitle className="sr-only">Edit Task</DrawerTitle>
            <Input
              value={todo.title}
              onChange={e => saveTodo({ ...todo, title: e.target.value })}
              className="text-xl font-bold border-none px-0 h-10 focus-visible:ring-0 shadow-none bg-transparent"
            />
          </DrawerHeader>

          <div className="space-y-6 mt-4">
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground uppercase">Note</label>
              <textarea
                className="w-full bg-background border border-border rounded-lg p-3 text-sm resize-none h-24 focus:outline-none focus:ring-1 focus:ring-ring"
                placeholder="Add a description..."
                value={todo.note || ''}
                onChange={e => saveTodo({ ...todo, note: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase">Priority</label>
                <select
                  value={todo.priority}
                  onChange={e => saveTodo({ ...todo, priority: e.target.value })}
                  className="w-full h-10 bg-background border border-border rounded-lg px-3 text-sm focus:outline-none"
                >
                  <option value="none">None</option>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground uppercase">Due Date</label>
                <Input
                  type="date"
                  value={todo.dueDate || ''}
                  onChange={e => saveTodo({ ...todo, dueDate: e.target.value || undefined })}
                  className="h-10 bg-background border-border"
                />
              </div>
            </div>

            {todo.completed && todo.completedAt && (
              <p className="text-xs text-muted-foreground">
                Completed {format(new Date(todo.completedAt), 'MMM d, yyyy · h:mm a')}
              </p>
            )}

            <div className="pt-4 flex gap-3">
              {todo.completed && (
                <Button
                  variant="outline"
                  className="flex-1 border-border"
                  onClick={() => {
                    saveTodo({ ...todo, completed: false, completedAt: undefined });
                    setDetailOpen(false);
                  }}
                >
                  Restore Task
                </Button>
              )}
              <Button
                variant="destructive"
                className="flex-1 bg-destructive text-destructive-foreground"
                onClick={async () => {
                  await deleteTodo(todo.id);
                  setDetailOpen(false);
                }}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete
              </Button>
            </div>
          </div>
        </DrawerContent>
      </Drawer>
    </>
  );
}
