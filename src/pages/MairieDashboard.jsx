import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function MairieDashboard() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState({ totalActes: 0, enAttente: 0, valides: 0, communes: [] })
  const navigate = useNavigate()

  useEffect(() => {
    const storedUser = localStorage.getItem('kananga_user')
    if (!storedUser) {
      navigate('/login')
      return
    }
    setUser(JSON.parse(storedUser))
    
    // Charger les statistiques globales (simulées pour l'instant)
    const fetchStats = async () => {
      // Plus tard, on fera de vraies requêtes sur la table 'actes'
      setStats({
        totalActes: 1250,
        enAttente: 45,
        valides: 1205,
        communes: [
          { nom: 'Kananga', actes: 400, attente: 10 },
          { nom: 'Katoka', actes: 250, attente: 15 },
          { nom: 'Ndesha', actes: 300, attente: 5 },
          { nom: 'Lukonga', actes: 150, attente: 10 },
          { nom: 'Nganza', actes: 150, attente: 5 },
        ]
      })
      setLoading(false)
    }
    fetchStats()
  }, [navigate])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    localStorage.removeItem('kananga_user')
    navigate('/login')
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center">Chargement...</div>

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-blue-900 text-white p-4 shadow-md flex justify-between items-center">
        <div>
          <h1 className="text-xl font-bold">Espace Mairie Centrale</h1>
          <p className="text-blue-200 text-sm">Supervision des 5 communes</p>
        </div>
        <div className="flex items-center space-x-4">
          <span className="text-sm">{user?.nom_complet}</span>
          <button onClick={handleLogout} className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg font-semibold transition">
            Déconnexion
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-6 space-y-6">
        {/* Statistiques Globales */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
            <h3 className="text-gray-500 text-sm font-semibold mb-1">Total Actes Délivrés</h3>
            <p className="text-4xl font-bold text-blue-900">{stats.totalActes}</p>
          </div>
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
            <h3 className="text-gray-500 text-sm font-semibold mb-1">Demandes en Attente</h3>
            <p className="text-4xl font-bold text-orange-500">{stats.enAttente}</p>
          </div>
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
            <h3 className="text-gray-500 text-sm font-semibold mb-1">Actes Validés</h3>
            <p className="text-4xl font-bold text-green-600">{stats.valides}</p>
          </div>
        </div>

        {/* Détail par Commune */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-4 border-b border-gray-200 bg-gray-50">
            <h2 className="text-lg font-bold text-gray-800">Activité par Commune</h2>
          </div>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-100 text-gray-600 text-sm border-b">
                <th className="p-3 font-semibold">Commune</th>
                <th className="p-3 font-semibold text-center">Actes Délivrés</th>
                <th className="p-3 font-semibold text-center">En Attente</th>
              </tr>
            </thead>
            <tbody>
              {stats.communes.map((c, i) => (
                <tr key={i} className="border-b hover:bg-gray-50">
                  <td className="p-3 font-medium text-gray-800">{c.nom}</td>
                  <td className="p-3 text-center text-blue-600 font-semibold">{c.actes}</td>
                  <td className="p-3 text-center text-orange-500 font-semibold">{c.attente}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  )
}