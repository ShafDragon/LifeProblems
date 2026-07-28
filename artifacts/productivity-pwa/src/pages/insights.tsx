import { useState, useMemo } from 'react';
import { useLiveQuery } from '@/hooks/use-store';
import { getDB } from '@/lib/db';
import { format, subDays, startOfDay, endOfDay, eachDayOfInterval } from 'date-fns';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  LineChart, Line, CartesianGrid, PieChart, Pie, Cell 
} from 'recharts';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function Insights() {
  const [period, setPeriod] = useState(7);
  
  const rawData = useLiveQuery(async () => {
    const db = await getDB();
    const areas = await db.getAll('lifeAreas');
    const activities = await db.getAll('activities');
    const taps = await db.getAll('tapRecords');
    const sessions = await db.getAll('pomodoroSessions');
    const todos = await db.getAll('todos');
    
    return { areas, activities, taps, sessions, todos };
  }, []);

  const data = useMemo(() => {
    if (!rawData) return null;
    
    const end = endOfDay(new Date());
    const start = startOfDay(subDays(end, period - 1));
    const startStr = format(start, 'yyyy-MM-dd');
    const endStr = format(end, 'yyyy-MM-dd');

    const periodTaps = rawData.taps.filter(t => t.date >= startStr && t.date <= endStr);
    const periodSessions = rawData.sessions.filter(s => s.date >= startStr && s.date <= endStr);
    const periodTodos = rawData.todos.filter(t => t.completed && t.completedAt && t.completedAt >= start.getTime() && t.completedAt <= end.getTime());

    // Daily breakdown for charts
    const days = eachDayOfInterval({ start, end });
    const dailyData = days.map(d => {
      const dStr = format(d, 'yyyy-MM-dd');
      const dTaps = periodTaps.filter(t => t.date === dStr).reduce((sum, t) => sum + t.count, 0);
      const dFocus = periodSessions.filter(s => s.date === dStr).reduce((sum, s) => sum + s.totalFocusMinutes, 0);
      return {
        date: format(d, 'MMM d'),
        taps: dTaps,
        focus: dFocus
      };
    });

    // Area breakdown
    const areaCounts: Record<string, number> = {};
    periodTaps.forEach(t => {
      areaCounts[t.areaId] = (areaCounts[t.areaId] || 0) + t.count;
    });

    const areaPieData = Object.entries(areaCounts).map(([id, count]) => {
      const area = rawData.areas.find(a => a.id === id);
      return { name: area?.name || 'Unknown', value: count };
    }).sort((a, b) => b.value - a.value);

    const totalTaps = periodTaps.reduce((sum, t) => sum + t.count, 0);
    const totalFocus = periodSessions.reduce((sum, s) => sum + s.totalFocusMinutes, 0);

    return { totalTaps, totalFocus, dailyData, areaPieData, periodTodos: periodTodos.length };
  }, [rawData, period]);

  if (!data) return null;

  // Monochrome colors for pie chart
  const COLORS = ['#ffffff', '#e5e5e5', '#cccccc', '#b3b3b3', '#999999', '#808080'];

  return (
    <div className="flex flex-col gap-8 py-4 pb-12">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">Insights</h1>
        <Select value={period.toString()} onValueChange={v => setPeriod(Number(v))}>
          <SelectTrigger className="w-36 h-8 text-xs bg-card border-card-border">
            <SelectValue placeholder="Period" />
          </SelectTrigger>
          <SelectContent className="bg-popover border-border">
            <SelectItem value="7">Last 7 days</SelectItem>
            <SelectItem value="14">Last 14 days</SelectItem>
            <SelectItem value="30">Last 30 days</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-card p-4 rounded-2xl border border-card-border">
          <div className="text-xs text-muted-foreground uppercase font-medium tracking-wider mb-2">Total Taps</div>
          <div className="text-3xl font-bold">{data.totalTaps}</div>
        </div>
        <div className="bg-card p-4 rounded-2xl border border-card-border">
          <div className="text-xs text-muted-foreground uppercase font-medium tracking-wider mb-2">Focus Min</div>
          <div className="text-3xl font-bold">{data.totalFocus}</div>
        </div>
      </div>

      {/* Daily Activity Chart */}
      <div className="bg-card p-4 rounded-2xl border border-card-border">
        <div className="text-sm font-semibold mb-6">Daily Activity</div>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.dailyData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
              <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} dy={10} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} dx={-10} />
              <Tooltip 
                contentStyle={{ backgroundColor: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                itemStyle={{ color: 'hsl(var(--foreground))' }}
              />
              <Line type="monotone" dataKey="taps" stroke="hsl(var(--foreground))" strokeWidth={3} dot={{ r: 4, fill: 'hsl(var(--background))', strokeWidth: 2 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Area Breakdown */}
      <div className="bg-card p-4 rounded-2xl border border-card-border">
        <div className="text-sm font-semibold mb-4">Distribution by Area</div>
        {data.areaPieData.length > 0 ? (
          <div className="h-56 w-full flex items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.areaPieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={2}
                  dataKey="value"
                  stroke="none"
                >
                  {data.areaPieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', borderRadius: '8px', color: 'hsl(var(--foreground))' }}
                  itemStyle={{ color: 'hsl(var(--foreground))' }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-col gap-2 min-w-32 pr-4">
              {data.areaPieData.slice(0, 5).map((entry, i) => (
                <div key={entry.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                    <span className="truncate max-w-20">{entry.name}</span>
                  </div>
                  <span className="font-semibold">{entry.value}</span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="h-32 flex items-center justify-center text-muted-foreground text-sm">
            No data for this period
          </div>
        )}
      </div>
      
      <div className="bg-card p-4 rounded-2xl border border-card-border flex justify-between items-center">
        <div className="text-sm font-medium">Tasks Completed</div>
        <div className="text-2xl font-bold">{data.periodTodos}</div>
      </div>
    </div>
  );
}
