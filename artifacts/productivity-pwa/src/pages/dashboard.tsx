import { useState, useRef } from 'react';
import { useLiveQuery, getTodayStr } from '@/hooks/use-store';
import { getDB } from '@/lib/db';
import {
  addTap, decrementTap, updateLifeArea, deleteLifeArea, addActivity,
  updateActivity, deleteActivity, moveActivity, reorderActivities,
} from '@/lib/actions';
import { format } from 'date-fns';
import { MoreHorizontal, Plus, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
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
              allAreas={areas}
            />
          );
        })}
      </div>

      <Dialog open={addAreaOpen} onOpenChange={setAddAreaOpen}>
        <Button
          variant="outline"
          className="w-full border-dashed h-14 mt-2 mb-4 text-muted-foreground bg-transparent"
          onClick={() => setAddAreaOpen(true)}
        >
          <Plus className="w-5 h-5 mr-2" />
          Add Area
        </Button>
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
            <Button onClick={handleAddArea} className="w-full text-primary-foreground bg-primary">
              Create Area
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AreaCard({ area, activities, areaCount, todayTaps, todayStr, settings, allAreas }: any) {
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
          <h2 className="text-lg font-semibold tracking-tight truncate min-w-0 flex-1 pr-2">{area.name}</h2>
        )}

        <div className="flex items-center gap-2 shrink-0">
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
              <DropdownMenuItem onClick={() => { setNewName(area.name); setIsEditing(true); }}>Rename</DropdownMenuItem>
              <DropdownMenuItem onClick={handleDelete} className="text-destructive focus:text-destructive">Delete</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Activities */}
      <div className="flex flex-col gap-1 p-2 pt-0 flex-1">
        {activities.map((act: any, index: number) => {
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
              allAreas={allAreas}
              activities={activities}
              index={index}
            />
          );
        })}

        {/* Add Activity */}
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

function ActivityRow({ activity, areaId, count, todayStr, haptic, animEnabled, allAreas, activities, index }: any) {
  const [clicks, setClicks] = useState<{ id: number; x: number; y: number }[]>([]);
  const clickIdRef = useRef(0);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState(activity.name);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const handleTap = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (haptic && navigator.vibrate) navigator.vibrate(10);

    if (animEnabled) {
      const newId = ++clickIdRef.current;
      setClicks(prev => [...prev, { id: newId, x, y }]);
      setTimeout(() => {
        setClicks(prev => prev.filter(c => c.id !== newId));
      }, 900);
    }

    addTap(activity.id, areaId, todayStr);
  };

  const handleMinus = (e: React.MouseEvent) => {
    e.stopPropagation();
    decrementTap(activity.id, todayStr);
  };

  const handleRename = async () => {
    if (renameValue.trim() && renameValue.trim() !== activity.name) {
      await updateActivity(activity.id, renameValue.trim());
    }
    setRenameOpen(false);
  };

  const handleDelete = async (preserveHistory: boolean) => {
    await deleteActivity(activity.id, preserveHistory);
    setDeleteOpen(false);
  };

  const handleMoveToArea = async (targetAreaId: string) => {
    await moveActivity(activity.id, targetAreaId);
  };

  const handleMoveUp = async () => {
    if (index === 0) return;
    const prev = activities[index - 1];
    const curr = activities[index];
    await reorderActivities([
      { id: curr.id, order: prev.order },
      { id: prev.id, order: curr.order },
    ]);
  };

  const handleMoveDown = async () => {
    if (index === activities.length - 1) return;
    const next = activities[index + 1];
    const curr = activities[index];
    await reorderActivities([
      { id: curr.id, order: next.order },
      { id: next.id, order: curr.order },
    ]);
  };

  const otherAreas = allAreas.filter((a: any) => a.id !== areaId);

  return (
    <>
      {/* Row — absolute tap button as background, controls on top */}
      <div className="relative flex items-center min-h-[48px] rounded-lg bg-secondary/30 overflow-visible">
        {/* Full-width tap zone */}
        <button
          className="absolute inset-0 rounded-lg active:bg-secondary/60 transition-colors select-none"
          onClick={handleTap}
          aria-label={`Count ${activity.name}`}
        />

        {/* Floating +1 animations */}
        <AnimatePresence>
          {clicks.map(click => (
            <motion.div
              key={click.id}
              initial={{ opacity: 1, y: click.y, x: click.x, scale: 0.8 }}
              animate={{ opacity: 0, y: click.y - 40, scale: 1.2 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              className="absolute pointer-events-none text-foreground font-bold text-sm z-10"
              style={{ left: 0, top: 0 }}
            >
              +1
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Title — flex-1, min-w-0 so it shrinks, never pushes right controls */}
        <span className="relative flex-1 min-w-0 px-3 text-[15px] font-medium truncate text-left pointer-events-none select-none">
          {activity.name}
        </span>

        {/* Right controls — count pill + context menu only (minus lives in the menu) */}
        <div className="relative flex items-center shrink-0 pr-1 gap-1">
          <span className="bg-muted px-2 py-0.5 rounded-full text-xs font-bold tabular-nums shrink-0 min-w-[28px] text-center">
            {count}
          </span>

          {/* Activity context menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="w-8 h-12 flex items-center justify-center text-muted-foreground/50 hover:text-muted-foreground active:scale-95 shrink-0 outline-none"
                aria-label="Activity options"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 border-border bg-popover text-popover-foreground">
              <DropdownMenuItem
                onClick={e => { e.stopPropagation(); handleMinus(e as any); }}
                disabled={count === 0}
                className="disabled:opacity-40"
              >
                − Subtract one
              </DropdownMenuItem>

              <DropdownMenuSeparator />

              <DropdownMenuItem
                onClick={() => {
                  setRenameValue(activity.name);
                  setRenameOpen(true);
                }}
              >
                Rename
              </DropdownMenuItem>

              {otherAreas.length > 0 && (
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>Move to</DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="border-border bg-popover text-popover-foreground">
                    {otherAreas.map((a: any) => (
                      <DropdownMenuItem key={a.id} onClick={() => handleMoveToArea(a.id)}>
                        {a.name}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              )}

              <DropdownMenuItem
                onClick={handleMoveUp}
                disabled={index === 0}
                className="disabled:opacity-40"
              >
                Move Up
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={handleMoveDown}
                disabled={index === activities.length - 1}
                className="disabled:opacity-40"
              >
                Move Down
              </DropdownMenuItem>

              <DropdownMenuSeparator />

              <DropdownMenuItem
                onClick={() => setDeleteOpen(true)}
                className="text-destructive focus:text-destructive"
              >
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Rename Dialog */}
      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>Rename Activity</DialogTitle>
            <DialogDescription className="sr-only">Enter a new name for this activity.</DialogDescription>
          </DialogHeader>
          <Input
            value={renameValue}
            onChange={e => setRenameValue(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleRename()}
            autoFocus
            className="mt-2"
          />
          <DialogFooter className="mt-4 flex gap-2">
            <Button variant="ghost" onClick={() => setRenameOpen(false)} className="flex-1">
              Cancel
            </Button>
            <Button onClick={handleRename} className="flex-1 bg-primary text-primary-foreground">
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-[380px]">
          <DialogHeader>
            <DialogTitle>Delete "{activity.name}"?</DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm mt-1">
              Choose what happens to the historical tap data for this activity.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 mt-4">
            <Button
              variant="outline"
              className="w-full h-auto py-3 text-left flex flex-col items-start gap-0.5 border-border"
              onClick={() => handleDelete(true)}
            >
              <span className="font-medium text-foreground">Keep statistics</span>
              <span className="text-xs text-muted-foreground font-normal">Remove the activity but preserve historical data</span>
            </Button>
            <Button
              variant="destructive"
              className="w-full h-auto py-3 text-left flex flex-col items-start gap-0.5 bg-destructive/10 text-destructive hover:bg-destructive hover:text-destructive-foreground border border-destructive/30"
              onClick={() => handleDelete(false)}
            >
              <span className="font-medium">Delete everything</span>
              <span className="text-xs font-normal opacity-80">Remove the activity and all its historical data</span>
            </Button>
            <Button variant="ghost" onClick={() => setDeleteOpen(false)} className="w-full text-muted-foreground">
              Cancel
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
