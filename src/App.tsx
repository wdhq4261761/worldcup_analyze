import { BrowserRouter, Route, Routes } from 'react-router-dom';
import AppShell from '@/components/AppShell';
import { AuthProvider } from '@/lib/auth';
import AdminData from '@/pages/AdminData';
import AuthPage from '@/pages/AuthPage';
import DailyPredictions from '@/pages/DailyPredictions';
import History from '@/pages/History';
import Home from '@/pages/Home';
import Predict from '@/pages/Predict';
import Standings from '@/pages/Standings';
import Teams from '@/pages/Teams';
import WorldCup2026 from '@/pages/WorldCup2026';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/register" element={<AuthPage mode="register" />} />
            <Route path="/history" element={<History />} />
            <Route path="/teams" element={<Teams />} />
            <Route path="/worldcup-2026" element={<WorldCup2026 />} />
            <Route path="/standings" element={<Standings />} />
            <Route path="/daily-predictions" element={<DailyPredictions />} />
            <Route path="/predict" element={<Predict />} />
            <Route path="/admin/data" element={<AdminData />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
