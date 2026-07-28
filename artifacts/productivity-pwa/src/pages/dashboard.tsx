import { useState, useCallback, useRef, useEffect } from 'react';
import { useLiveQuery, getTodayStr } from '@/hooks/use-store';
import { getDB } from '@/lib/db';
import { addTap, decrementTap, updateLifeArea, deleteLifeArea, addActivity } from '@/lib/actions';
import { format } from 'date-fns';
import { MoreHorizontal, Plus, Minus, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export default function Dashboard() {
  const todayStr = getTodayStr();

  const areas = useLiveQuery(async () => {
    const db = await getDB();
    const all = await db.getAll('lifeAreas');
    return all.sort((a, b) => a.order - b.order);
  }, []);

  const activities = useLiveQuery(async () => {
    const db = await getDB();
    return await db.getAll('activities');
  }, []);

  const todayTaps = useLiveQuery(async () => {
    const db = await getDB();
    return await db.getAllFromIndex('tapRecords', 'by-date', todayStr);
  }, [todayStr]);

  const settings = useLiveQuery(async () => {
    const db = await getDB();
    return await db.get('settings', 'main');
  }, []);

  const [addAreaOpen, setAddAreaOpen] = useState(false);
  const [newAreaName, setNewAreaName] = useState('');

  const handleAddArea = async () => {
    if (!newAreaName.trim()) return;
    const db = await getDB();
    const order = areas ? areas.length : 0;
    await db.put('lifeAreas', {
      id: crypto.randomUUID(),
      name: newAreaName.trim(),
      order,
      createdAt: Date.now()
    });
    setAddAreaOpen(false);
    setNewAreaName('');
    import('@/hooks/use-store').then(m => m.triggerDbUpdate());
  };

  if (!areas || !activities || !todayTaps || !settings) return null;

  const totalTaps = todayTaps.reduce((acc, t) => acc + t.count, 0);

  // Determine most active area
  const areaCounts: Record<string, number> = {};
  todayTaps.forEach(t => {
    areaCounts[t.areaId] = (areaCounts[t.areaId] || 0) + t.count;
  });
  
  let mostActiveArea = '';
  let highestCount = -1;
  for (const [aId, count] of Object.entries(areaCounts)) {
    if (count > highestCount) {
      highestCount = count;
      const a = areas.find(x => x.id === aId);
      if (a) mostActiveArea = a.name;
    }
  }

  // Column logic
  let gridCols = 'grid-cols-1';
  if (areas.length >= 3) gridCols = 'grid-cols-2';

  return (
    <div className="flex flex-col gap-6">
      {/* Top Summary */}
      <div className="flex flex-col mt-4">
        <h1 className="text-xl font-semibold tracking-tight">
          {format(new Date(), 'EEEE, MMMM do')}
        </h1>
        {settings.showDailyTotal && (
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-4xl font-bold tracking-tighter">{totalTaps}</span>
            <span className="text-sm font-medium text-muted-foreground">taps today</span>
          </div>
        )}
        {mostActiveArea && (
          <p className="text-xs text-muted-foreground mt-1 tracking-wide uppercase">
            Most active: {mostActiveArea} ({highestCount})
          </p>
        )}
      </div>

      {/* Areas Grid */}
      <div className={`grid gap-4 ${gridCols}`}>
        {areas.map(area => {
          const areaActivities = activities
            .filter(a => a.areaId === area.id)
            .sort((a, b) => a.order - b.order);
          const aCount = areaCounts[area.id] || 0;
          
          return (
            <AreaCard 
              key={area.id} 
              area={area} 
              activities={areaActivities} 
              areaCount={aCount}
              todayTaps={todayTaps}
              todayStr={todayStr}
              settings={settings}
            />
          );
        })}
      </div>

      <Dialog open={addAreaOpen} onOpenChange={setAddAreaOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" className="w-full border-dashed h-14 mt-2 mb-4 text-muted-foreground bg-transparent">
            <Plus className="w-5 h-5 mr-2" />
            Add Area
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>New Area</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <Input 
              placeholder="e.g. Health, Relationships" 
              value={newAreaName}
              onChange={(e) => setNewAreaName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddArea()}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button onClick={handleAddArea} className="w-full text-primary-foreground bg-primary">Create Area</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AreaCard({ area, activities, areaCount, todayTaps, todayStr, settings }: any) {
  const [isEditing, setIsEditing] = useState(false);
  const [newName, setNewName] = useState(area.name);
  const [addActOpen, setAddActOpen] = useState(false);
  const [newActName, setNewActName] = useState('');

  const saveName = async () => {
    if (newName.trim() && newName !== area.name) {
      await updateLifeArea(area.id, newName.trim());
    }
    setIsEditing(false);
  };

  const handleAddAct = async () => {
    if (newActName.trim()) {
      await addActivity(area.id, newActName.trim());
      setNewActName('');
      setAddActOpen(false);
    }
  };

  const handleDelete = async () => {
    if (settings.confirmBeforeDelete) {
      if (confirm(`Delete area "${area.name}"?`)) {
        await deleteLifeArea(area.id);
      }
    } else {
      await deleteLifeArea(area.id);
    }
  };

  return (
    <div className="bg-card rounded-[16px] border border-card-border overflow-hidden flex flex-col relative">
      {/* Header */}
      <div className="flex items-center justify-between p-4 pb-2">
        {isEditing ? (
          <Input 
            className="h-8 text-lg font-semibold bg-transparent border-b rounded-none px-0 focus-visible:ring-0" 
            value={newName}
            onChange={e => setNewName(e.target.value)}
            onBlur={saveName}
            onKeyDown={e => e.key === 'Enter' && saveName()}
            autoFocus
          />
        ) : (
          <h2 className="text-lg font-semibold tracking-tight">{area.name}</h2>
        )}

        <div className="flex items-center gap-2">
          {settings.showAreaTotals && (
            <span className="text-2xl font-bold tracking-tighter">{areaCount}</span>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="p-1 text-muted-foreground hover:text-foreground outline-none active:scale-95">
                <MoreHorizontal className="w-5 h-5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40 border-border bg-popover text-popover-foreground">
              <DropdownMenuItem onClick={() => setIsEditing(true)}>Rename</DropdownMenuItem>
              <DropdownMenuItem onClick={handleDelete} className="text-destructive focus:text-destructive">Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Activities */}
      <div className="flex flex-col gap-1 p-2 pt-0 flex-1">
        {activities.map((act: any) => {
          const record = todayTaps.find((t: any) => t.activityId === act.id);
          const count = record ? record.count : 0;
          return (
            <ActivityRow 
              key={act.id} 
              activity={act} 
              areaId={area.id}
              count={count} 
              todayStr={todayStr}
              haptic={settings.hapticEnabled}
              animEnabled={settings.tapAnimationsEnabled}
            />
          );
        })}

        {/* Add Activity Button/Input */}
        {addActOpen ? (
          <div className="flex items-center gap-2 px-2 mt-2">
            <Input 
              value={newActName}
              onChange={e => setNewActName(e.target.value)}
              placeholder="Activity name"
              className="h-8 text-sm"
              onKeyDown={e => e.key === 'Enter' && handleAddAct()}
              autoFocus
            />
            <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" onClick={() => setAddActOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <button 
            onClick={() => setAddActOpen(true)}
            className="flex items-center justify-center h-10 mt-1 rounded-lg border border-dashed border-card-border text-muted-foreground hover:text-foreground transition-colors active:bg-secondary/50"
          >
            <Plus className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}

function ActivityRow({ activity, areaId, count, todayStr, haptic, animEnabled }: any) {
  const [clicks, setClicks] = useState<{id: number, x: number, y: number}[]>([]);
  const clickIdRef = useRef(0);

  const handleTap = (e: React.MouseEvent<HTMLButtonElement>) => {
    // Determine click position relative to button
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (haptic && navigator.vibrate) {
      navigator.vibrate(10);
    }

    if (animEnabled) {
      const newId = ++clickIdRef.current;
      setClicks(prev => [...prev, { id: newId, x, y }]);
      setTimeout(() => {
        setClicks(prev => prev.filter(c => c.id !== newId));
      }, 1000);
    }

    // Optimistic UI handled by the live DB update which is fast enough for IndexedDB,
    // but a real setState could be added if needed. Given local DB, latency is ~1ms.
    addTap(activity.id, areaId, todayStr);
  };

  const handleMinus = (e: React.MouseEvent) => {
    e.stopPropagation(); // prevent tapping the row
    decrementTap(activity.id, todayStr);
  };

  return (
    <div className="relative group flex items-center h-12 rounded-lg bg-secondary/30">
      <button 
        className="flex-1 flex items-center justify-between px-3 h-full outline-none select-none active:bg-secondary/60 transition-colors rounded-l-lg"
        onClick={handleTap}
      >
        <span className="text-[15px] font-medium tracking-tight truncate pr-2 text-left">
          {activity.name}
        </span>
        <span className="flex-none bg-muted px-2 py-0.5 rounded-full text-xs font-bold text-foreground">
          {count}
        </span>
        
        {/* Floating +1 animations */}
        <AnimatePresence>
          {clicks.map(click => (
            <motion.div
              key={click.id}
              initial={{ opacity: 1, y: click.y, x: click.x, scale: 0.8 }}
              animate={{ opacity: 0, y: click.y - 40, scale: 1.2 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="absolute pointer-events-none text-foreground font-bold text-sm"
              style={{ left: 0, top: 0 }}
            >
              +1
            </motion.div>
          ))}
        </AnimatePresence>
      </button>
      
      {/* Minus button only shows when count > 0 */}
      {count > 0 && (
        <button 
          onClick={handleMinus}
          className="w-10 h-full flex items-center justify-center text-muted-foreground hover:text-foreground active:bg-secondary/80 transition-colors rounded-r-lg"
        >
          <Minus className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
