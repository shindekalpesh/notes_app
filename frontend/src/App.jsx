import { useAuth } from "./auth.jsx";
import AuthPage from "./pages/AuthPage.jsx";
import NotesPage from "./pages/NotesPage.jsx";

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <p className="boot">Loading…</p>;
  return user ? <NotesPage /> : <AuthPage />;
}
