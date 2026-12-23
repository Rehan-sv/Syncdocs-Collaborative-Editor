import { useRoute } from './lib/router';
import Dashboard from './pages/Dashboard';
import AssetPage from './pages/AssetPage';

export default function App() {
  const route = useRoute();
  return route.page === 'editor' ? <AssetPage key={route.id} id={route.id} /> : <Dashboard />;
}
