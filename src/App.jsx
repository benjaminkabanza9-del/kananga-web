import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import BourgmestreDashboard from './pages/BourgmestreDashboard'
import MairieDashboard from './pages/MairieDashboard'
import AgentDashboard from './pages/AgentDashboard'
import NouveauDossier from './pages/NouveauDossier'
import VerifierActe from './pages/VerifierActe' // 👈 Route publique de vérification

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* === ROUTES PUBLIQUES (aucune authentification requise) === */}
        <Route path="/" element={<Login />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        
        {/* 👇 Vérification d'authenticité via QR Code — PUBLIQUE */}
        <Route path="/verifier/:numeroSuivi" element={<VerifierActe />} />

        {/* === ROUTES PRIVÉES (nécessitent une session) === */}
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/bourgmestre" element={<BourgmestreDashboard />} />
        <Route path="/mairie" element={<MairieDashboard />} />
        <Route path="/agent" element={<AgentDashboard />} />
        <Route path="/agent/nouveau" element={<NouveauDossier />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App