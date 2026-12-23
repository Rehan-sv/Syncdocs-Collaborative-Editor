import { useAuth } from './lib/auth';
import { useRoute } from './lib/router';
import Dashboard from './pages/Dashboard';
import AssetPage from './pages/AssetPage';
import Works from './pages/Works';

export default function App() {
  const route = useRoute();
  const { ready } = useAuth();
  if (!ready) return null; // editors need to know who is here before they join
  if (route.page === 'editor') return <AssetPage key={route.id} id={route.id} />;
  return route.page === 'works' ? <Works /> : <Dashboard />;
}
