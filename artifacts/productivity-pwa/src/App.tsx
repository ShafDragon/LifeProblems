import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Route, Switch, Router as WouterRouter } from 'wouter';
import { Shell } from '@/components/layout/shell';
import Dashboard from '@/pages/dashboard';
import Pomodoro from '@/pages/pomodoro';
import Todo from '@/pages/todo';
import Insights from '@/pages/insights';
import Settings from '@/pages/settings';
import NotFound from '@/pages/not-found';
import { useDataStore } from '@/hooks/use-store';

const queryClient = new QueryClient();

function Router() {
  return (
    <Shell>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/pomodoro" component={Pomodoro} />
        <Route path="/todo" component={Todo} />
        <Route path="/insights" component={Insights} />
        <Route path="/settings" component={Settings} />
        <Route component={NotFound} />
      </Switch>
    </Shell>
  );
}

function App() {
  const { isReady } = useDataStore();

  if (!isReady) {
    return <div className="min-h-screen bg-black" />; // Black loading screen
  }

  return (
    <QueryClientProvider client={queryClient}>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        <Router />
      </WouterRouter>
    </QueryClientProvider>
  );
}

export default App;
