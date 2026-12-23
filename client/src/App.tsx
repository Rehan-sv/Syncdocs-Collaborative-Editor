import { useRoute } from './lib/router';
import Dashboard from './pages/Dashboard';
import EditorPage from './pages/Editor';

export default function App() {
  const route = useRoute();
  return route.page === 'editor' ? <EditorPage id={route.id} /> : <Dashboard />;
}
