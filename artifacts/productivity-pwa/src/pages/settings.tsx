import { useState } from 'react';
import { useLiveQuery } from '@/hooks/use-store';
import { updateSettings } from '@/lib/actions';
import { getDB, defaultSettings } from '@/lib/db';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { ChevronLeft, Download, Upload, AlertTriangle } from 'lucide-react';
import { Link } from 'wouter';

export default function Settings() {
  const settings = useLiveQuery(async () => {
    const db = await getDB();
    return await db.get('settings', 'main') || defaultSettings;
  }, []);

  if (!settings) return null;

  const toggleSetting = async (key: string, value: boolean) => {
    await updateSettings({ [key]: value });
  };

  const updatePomodoro = async (key: string, value: any) => {
    await updateSettings({
      pomodoroSettings: { ...settings.pomodoroSettings, [key]: value },
    });
  };

  const handleExport = async () => {
    const db = await getDB();
    const data = {
      lifeAreas: await db.getAll('lifeAreas'),
      activities: await db.getAll('activities'),
      tapRecords: await db.getAll('tapRecords'),
      pomodoroSessions: await db.getAll('pomodoroSessions'),
      todos: await db.getAll('todos'),
      settings: await db.get('settings', 'main'),
      exportedAt: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `focus-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearAll = async () => {
    if (confirm('WARNING: This will permanently delete all your data. Are you sure?')) {
      const db = await getDB();
      await db.clear('lifeAreas');
      await db.clear('activities');
      await db.clear('tapRecords');
      await db.clear('pomodoroSessions');
      await db.clear('todos');
      await db.delete('settings', 'main');
      window.location.href = '/';
    }
  };

  return (
    <div className="flex flex-col gap-6 py-4 pb-12">
      <div className="flex items-center mb-2">
        <Link href="/" className="p-2 -ml-2 text-muted-foreground hover:text-foreground active:scale-95">
          <ChevronLeft className="w-6 h-6" />
        </Link>
        <h1 className="text-xl font-bold ml-2">Settings</h1>
      </div>

      <div className="space-y-8">

        {/* Interaction */}
        <section className="space-y-4">
          <h2 className="text-xs font-semibold tracking-widest text-muted-foreground uppercase px-2">Interaction</h2>
          <div className="bg-card rounded-2xl border border-card-border overflow-hidden divide-y divide-border">
            <SettingRow
              label="Haptic Feedback"
              description="Vibrate on tap"
              control={<Switch checked={settings.hapticEnabled} onCheckedChange={v => toggleSetting('hapticEnabled', v)} />}
            />
            <SettingRow
              label="Tap Animations"
              description="Show floating +1"
              control={<Switch checked={settings.tapAnimationsEnabled} onCheckedChange={v => toggleSetting('tapAnimationsEnabled', v)} />}
            />
          </div>
        </section>

        {/* Dashboard Display */}
        <section className="space-y-4">
          <h2 className="text-xs font-semibold tracking-widest text-muted-foreground uppercase px-2">Dashboard</h2>
          <div className="bg-card rounded-2xl border border-card-border overflow-hidden divide-y divide-border">
            <SettingRow
              label="Show Area Totals"
              description="Total count on each area card"
              control={<Switch checked={settings.showAreaTotals} onCheckedChange={v => toggleSetting('showAreaTotals', v)} />}
            />
            <SettingRow
              label="Show Daily Total"
              description="Overall tap count at the top"
              control={<Switch checked={settings.showDailyTotal} onCheckedChange={v => toggleSetting('showDailyTotal', v)} />}
            />
            <SettingRow
              label="Confirm Before Delete"
              description="Ask before removing an area"
              control={<Switch checked={settings.confirmBeforeDelete} onCheckedChange={v => toggleSetting('confirmBeforeDelete', v)} />}
            />
          </div>
        </section>

        {/* To-Do */}
        <section className="space-y-4">
          <h2 className="text-xs font-semibold tracking-widest text-muted-foreground uppercase px-2">To-Do</h2>
          <div className="bg-card rounded-2xl border border-card-border overflow-hidden divide-y divide-border">
            <SettingRow
              label="Show Completed Tasks"
              description="Show a collapsible completed section in Today and All views"
              control={
                <Switch
                  checked={settings.showCompletedTodos ?? true}
                  onCheckedChange={v => toggleSetting('showCompletedTodos', v)}
                />
              }
            />
            <SettingRow
              label="Week Starts on Monday"
              control={<Switch checked={settings.weekStartsMonday} onCheckedChange={v => toggleSetting('weekStartsMonday', v)} />}
            />
          </div>
        </section>

        {/* Pomodoro */}
        <section className="space-y-4">
          <h2 className="text-xs font-semibold tracking-widest text-muted-foreground uppercase px-2">Pomodoro</h2>
          <div className="bg-card rounded-2xl border border-card-border overflow-hidden divide-y divide-border">
            <SettingRow
              label="Work Duration (min)"
              control={
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={settings.pomodoroSettings.workMinutes}
                  onChange={e => updatePomodoro('workMinutes', Number(e.target.value))}
                  className="w-16 bg-background border border-border rounded text-center h-8 text-sm"
                />
              }
            />
            <SettingRow
              label="Short Break (min)"
              control={
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={settings.pomodoroSettings.shortBreakMinutes}
                  onChange={e => updatePomodoro('shortBreakMinutes', Number(e.target.value))}
                  className="w-16 bg-background border border-border rounded text-center h-8 text-sm"
                />
              }
            />
            <SettingRow
              label="Long Break (min)"
              control={
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={settings.pomodoroSettings.longBreakMinutes}
                  onChange={e => updatePomodoro('longBreakMinutes', Number(e.target.value))}
                  className="w-16 bg-background border border-border rounded text-center h-8 text-sm"
                />
              }
            />
            <SettingRow
              label="Sound Alerts"
              control={<Switch checked={settings.pomodoroSettings.soundEnabled} onCheckedChange={v => updatePomodoro('soundEnabled', v)} />}
            />
            <SettingRow
              label="Auto-start Breaks"
              control={<Switch checked={settings.pomodoroSettings.autoStartBreaks} onCheckedChange={v => updatePomodoro('autoStartBreaks', v)} />}
            />
            <SettingRow
              label="Auto-start Work"
              control={<Switch checked={settings.pomodoroSettings.autoStartWork} onCheckedChange={v => updatePomodoro('autoStartWork', v)} />}
            />
          </div>
        </section>

        {/* Data */}
        <section className="space-y-4">
          <h2 className="text-xs font-semibold tracking-widest text-muted-foreground uppercase px-2">Data & Storage</h2>
          <div className="flex flex-col gap-3">
            <Button
              variant="outline"
              className="w-full justify-start h-12 bg-card border-card-border text-foreground"
              onClick={handleExport}
            >
              <Download className="w-4 h-4 mr-3 text-muted-foreground" />
              Export Backup
            </Button>

            <Button
              variant="destructive"
              className="w-full justify-start h-12 bg-card border-destructive/30 text-destructive hover:bg-destructive hover:text-destructive-foreground mt-4"
              onClick={handleClearAll}
            >
              <AlertTriangle className="w-4 h-4 mr-3" />
              Delete All Data
            </Button>
          </div>
        </section>
      </div>
    </div>
  );
}

function SettingRow({ label, description, control }: any) {
  return (
    <div className="flex items-center justify-between p-4 px-5 gap-4">
      <div className="flex flex-col gap-0.5 flex-1 min-w-0">
        <span className="text-sm font-medium">{label}</span>
        {description && <span className="text-xs text-muted-foreground leading-snug">{description}</span>}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}
