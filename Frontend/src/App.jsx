import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import './App.css'
import { AuthProvider, RequireAuth } from './dashboard/AuthContext'
import DashboardLayout from './dashboard/DashboardLayout'
import AuthPage from './pages/AuthPage'
import Appearance from './dashboard/Appearance'
import Conversations from './dashboard/Conversations'
import Knowledge from './dashboard/Knowledge'
import Overview from './dashboard/Overview'
import Placeholder from './dashboard/Placeholder'
import Settings from './dashboard/Settings'
import LandingPage from './pages/LandingPage'

export default function App() {
  return <BrowserRouter>
    <AuthProvider>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/dashboard" element={<RequireAuth><DashboardLayout /></RequireAuth>}>
          <Route index element={<Overview />} />
          <Route path="knowledge" element={<Knowledge />} />
          <Route path="appearance" element={<Appearance />} />
          <Route path="conversations" element={<Conversations />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  </BrowserRouter>
}
