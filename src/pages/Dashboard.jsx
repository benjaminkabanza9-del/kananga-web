import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'

export default function Dashboard() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('stats') 
  const navigate = useNavigate()

  // Statistiques globales
  const [stats, setStats] = useState({ totalUsers: 0, totalCommunes: 0, totalMairies: 0 })

  // États liste
  const [usersList, setUsersList] = useState([])
  const [communesList, setCommunesList] = useState([])
  const [logsList, setLogsList] = useState([])
  const [logsGroupedByDay, setLogsGroupedByDay] = useState({})
  
  const [loadingData, setLoadingData] = useState(false)
  const [loadingLogs, setLoadingLogs] = useState(false)

  // Modales
  const [modalAction, setModalAction] = useState(null) 
  const [modalPassword, setModalPassword] = useState(null) 
  const [newPasswordInput, setNewPasswordInput] = useState('')
  const [modalSuccess, setModalSuccess] = useState(null) 

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { navigate('/login'); return }
      setUser(session.user)
      setLoading(false)
      fetchStats()
    }
    checkUser()
  }, [navigate])

  useEffect(() => {
    if (activeTab === 'users') fetchUsers()
    if (activeTab === 'communes') fetchCommunes()
    if (activeTab === 'logs') fetchLogs()
  }, [activeTab])

  const fetchStats = async () => {
    const { count: usersCount } = await supabase.from('profiles').select('*', { count: 'exact', head: true })
    const { count: communesCount } = await supabase.from('communes').select('*', { count: 'exact', head: true })
    const { count: mairiesCount } = await supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'mairie')
    
    setStats({
      totalUsers: usersCount || 0,
      totalCommunes: communesCount || 0,
      totalMairies: mairiesCount || 0
    })
  }

  const fetchUsers = async () => {
    setLoadingData(true)
    const { data } = await supabase.from('profiles').select(`*, communes ( nom )`).order('created_at', { ascending: false })
    if (data) setUsersList(data)
    setLoadingData(false)
  }

  const fetchCommunes = async () => {
    setLoadingData(true)
    const { data } = await supabase.from('communes').select('*').order('nom')
    if (data) setCommunesList(data)
    setLoadingData(false)
  }

  const fetchLogs = async () => {
    setLoadingLogs(true)
    const { data } = await supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500)

    if (data) {
      setLogsList(data)
      const grouped = data.reduce((acc, log) => {
        const dateStr = new Date(log.created_at).toLocaleDateString('fr-FR')
        if (!acc[dateStr]) acc[dateStr] = []
        acc[dateStr].push(log)
        return acc
      }, {})
      setLogsGroupedByDay(grouped)
    }
    setLoadingLogs(false)
  }

  const calculateSessionDuration = (userName, logsForUser) => {
    const loginLog = logsForUser.find(l => l.action === 'Connexion' && l.nom_complet === userName)
    const logoutLog = logsForUser.find(l => l.action === 'Déconnexion' && l.nom_complet === userName)
    
    if (loginLog && logoutLog) {
      const start = new Date(loginLog.created_at).getTime()
      const end = new Date(logoutLog.created_at).getTime()
      const diffMinutes = Math.floor((end - start) / 60000)
      
      if (diffMinutes < 60) return `${diffMinutes} minutes`
      const heures = Math.floor(diffMinutes / 60)
      const minutes = diffMinutes % 60
      return `${heures}h ${minutes}min`
    }
    return null
  }

  const handleLogout = async () => {
    const storedUser = localStorage.getItem('kananga_user')
    if (storedUser) {
      const parsedUser = JSON.parse(storedUser)
      await supabase.from('audit_logs').insert([{
        user_id: parsedUser.id,
        nom_complet: parsedUser.nom_complet,
        action: 'Déconnexion',
        details: `L'utilisateur s'est déconnecté.`
      }])
    }

    await supabase.auth.signOut()
    localStorage.removeItem('kananga_user')
    navigate('/login')
  }

  // --- ACTIONS UTILISATEURS ---
  const handleUpdateStatus = (userId, newStatut) => {
    setModalAction({
      title: newStatut === 'actif' ? "Valider le compte" : "Bloquer le compte",
      text: newStatut === 'actif' ? "Voulez-vous vraiment valider/débloquer ce compte ?" : "Bloquer ce compte ? L'utilisateur ne pourra plus se connecter.",
      onConfirm: async () => {
        const { error } = await supabase.from('profiles').update({ statut: newStatut }).eq('id', userId)
        if (!error) {
          fetchUsers(); fetchStats();
          setModalAction({ title: "Succès", text: "Statut mis à jour.", isSuccess: true })
        } else {
          setModalAction({ title: "Erreur", text: error.message, isError: true })
        }
      }
    })
  }

  const handleResetPassword = (userId, nom, role, commune) => {
    setNewPasswordInput(''); setModalSuccess(null); setModalPassword({ userId, nom, role, commune })
  }

  const submitNewPassword = async () => {
    if (newPasswordInput.length < 6) { setModalSuccess({ type: 'error', text: "Minimum 6 caractères." }); return; }
    const { error } = await supabase.rpc('reset_user_password', { p_user_id: modalPassword.userId, p_new_password: newPasswordInput })
    if (error) setModalSuccess({ type: 'error', text: "Erreur : " + error.message })
    else { setModalSuccess({ type: 'success', text: "Mot de passe réinitialisé !" }); setNewPasswordInput('') }
  }

  const handleDeleteUser = (userId) => {
    setModalAction({
      title: "Supprimer le compte",
      text: "⚠️ ATTENTION : Supprimer définitivement ce compte ?",
      isDanger: true,
      onConfirm: async () => {
        const { error } = await supabase.from('profiles').delete().eq('id', userId)
        if (!error) {
          fetchUsers(); fetchStats();
          setModalAction({ title: "Succès", text: "Compte supprimé.", isSuccess: true })
        } else {
          setModalAction({ title: "Erreur", text: error.message, isError: true })
        }
      }
    })
  }

  // --- 👇 NOUVELLE ACTION : SUPPRIMER UNE COMMUNE ---
  const handleDeleteCommune = (id, nom) => {
    setModalAction({
      title: "Supprimer la commune",
      text: `⚠️ ATTENTION : Voulez-vous vraiment supprimer définitivement la commune "${nom}" ? Si des actes y sont rattachés, la suppression échouera.`,
      isDanger: true,
      onConfirm: async () => {
        const { error } = await supabase.from('communes').delete().eq('id', id)
        if (!error) {
          fetchCommunes(); fetchStats();
          setModalAction({ title: "Succès", text: "Commune supprimée avec succès.", isSuccess: true })
        } else {
          // Gestion de l'erreur de clé étrangère (si la commune a des actes)
          if (error.code === '23503') {
            setModalAction({ 
              title: "Impossible de supprimer", 
              text: `La commune "${nom}" contient des actes ou des agents. Vous ne pouvez pas la supprimer pour préserver l'intégrité des données.`, 
              isError: true 
            })
          } else {
            setModalAction({ title: "Erreur", text: error.message, isError: true })
          }
        }
      }
    })
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center text-xl text-gray-500">Chargement du système...</div>

  return (
    <div className="min-h-screen bg-gray-100 flex relative">
      
      {/* ===== MODALES ===== */}
      {modalAction && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={() => setModalAction(null)}></div>
          <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 relative z-10 border border-gray-100 animate-fade-in">
            {modalAction.isSuccess ? (
              <div className="text-center">
                <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100 mb-4"><span className="text-2xl">✅</span></div>
                <h3 className="text-lg font-bold text-gray-800 mb-2">Succès !</h3>
                <p className="text-gray-600 mb-6">{modalAction.text}</p>
                <button onClick={() => setModalAction(null)} className="w-full px-4 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition">OK</button>
              </div>
            ) : modalAction.isError ? (
              <div className="text-center">
                 <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4"><span className="text-2xl">❌</span></div>
                <h3 className="text-lg font-bold text-gray-800 mb-2">Erreur</h3>
                <p className="text-gray-600 mb-6">{modalAction.text}</p>
                <button onClick={() => setModalAction(null)} className="w-full px-4 py-2 text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition">Fermer</button>
              </div>
            ) : (
              <>
                <h3 className="text-lg font-bold text-gray-800 mb-2">{modalAction.title}</h3>
                <p className="text-gray-600 mb-6">{modalAction.text}</p>
                <div className="flex justify-end space-x-3">
                  <button onClick={() => setModalAction(null)} className="px-4 py-2 text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition">Annuler</button>
                  <button onClick={modalAction.onConfirm} className={`px-4 py-2 text-white rounded-lg font-medium transition ${modalAction.isDanger ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}>Confirmer</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {modalPassword && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={() => { setModalPassword(null); setModalSuccess(null); }}></div>
          <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 relative z-10 border border-gray-100 animate-fade-in">
            {modalSuccess ? (
              <div className="text-center">
                <div className={`mx-auto flex items-center justify-center h-12 w-12 rounded-full mb-4 ${modalSuccess.type === 'success' ? 'bg-green-100' : 'bg-red-100'}`}>
                  <span className="text-2xl">{modalSuccess.type === 'success' ? '✅' : '❌'}</span>
                </div>
                <h3 className="text-lg font-bold text-gray-800 mb-2">{modalSuccess.type === 'success' ? 'Succès !' : 'Erreur'}</h3>
                <p className="text-gray-600 mb-6">{modalSuccess.text}</p>
                <button onClick={() => { setModalPassword(null); setModalSuccess(null); }} className="w-full px-4 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition">OK</button>
              </div>
            ) : (
              <>
                <h3 className="text-lg font-bold text-gray-800 mb-4">Réinitialiser le mot de passe</h3>
                <div className="bg-gray-50 p-3 rounded-lg mb-6 text-sm border border-gray-100">
                  <p className="font-bold text-gray-800 mb-1">{modalPassword.nom}</p>
                  <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded text-xs font-semibold uppercase">{modalPassword.role}</span>
                </div>
                <input 
                  type="text" value={newPasswordInput} onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder="Nouveau mot de passe" autoFocus
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none mb-2"
                />
                <p className="text-xs text-gray-500 mb-6">Minimum 6 caractères.</p>
                <div className="flex justify-end space-x-3">
                  <button onClick={() => setModalPassword(null)} className="px-4 py-2 text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition">Annuler</button>
                  <button onClick={submitNewPassword} className="px-4 py-2 text-white bg-purple-600 hover:bg-purple-700 rounded-lg font-medium transition">Enregistrer</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ===== SIDEBAR ===== */}
      <div className="w-64 bg-blue-900 text-white flex flex-col shadow-xl z-10">
        <div className="p-6 text-center border-b border-blue-800">
          <h1 className="text-2xl font-bold tracking-wider">KANANGA</h1>
          <p className="text-xs text-blue-300 mt-1 uppercase font-semibold">Super Administration</p>
        </div>
        
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          <p className="px-4 text-xs font-bold text-blue-400 uppercase tracking-wider mb-2 mt-2">Général</p>
          
          <button onClick={() => setActiveTab('stats')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition font-medium ${activeTab === 'stats' ? 'bg-blue-700 text-white shadow-inner' : 'text-blue-200 hover:bg-blue-800 hover:text-white'}`}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path></svg>
            Tableau de bord
          </button>
          
          <button onClick={() => setActiveTab('logs')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition font-medium ${activeTab === 'logs' ? 'bg-blue-700 text-white shadow-inner' : 'text-blue-200 hover:bg-blue-800 hover:text-white'}`}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
            Journal d'activité
          </button>

          <p className="px-4 text-xs font-bold text-blue-400 uppercase tracking-wider mb-2 mt-6">Administration</p>
          
          <button onClick={() => setActiveTab('users')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition font-medium ${activeTab === 'users' ? 'bg-blue-700 text-white shadow-inner' : 'text-blue-200 hover:bg-blue-800 hover:text-white'}`}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
            Gestion des accès
          </button>

          <button onClick={() => setActiveTab('communes')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition font-medium ${activeTab === 'communes' ? 'bg-blue-700 text-white shadow-inner' : 'text-blue-200 hover:bg-blue-800 hover:text-white'}`}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path></svg>
            Communes
          </button>

          <p className="px-4 text-xs font-bold text-blue-400 uppercase tracking-wider mb-2 mt-6">Système</p>
          
          <button onClick={() => setActiveTab('settings')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition font-medium ${activeTab === 'settings' ? 'bg-blue-700 text-white shadow-inner' : 'text-blue-200 hover:bg-blue-800 hover:text-white'}`}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
            Paramètres
          </button>
        </nav>

        <div className="p-4 border-t border-blue-800">
          <button onClick={handleLogout} className="w-full flex justify-center items-center gap-2 bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg text-sm font-bold transition shadow-md">
            Déconnexion
          </button>
        </div>
      </div>

      {/* ===== CONTENU ===== */}
      <div className="flex-1 p-8 overflow-y-auto">
        
        {/* 1. STATS */}
        {activeTab === 'stats' && (
          <div className="space-y-8 animate-fade-in">
            <div>
              <h2 className="text-3xl font-bold text-gray-800">Vue d'ensemble</h2>
              <p className="text-gray-500 mt-1">Gestion du système et des accès.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-2xl shadow-sm border-t-4 border-t-purple-500">
                <p className="text-gray-500 text-sm font-bold uppercase mb-2">Utilisateurs</p>
                <p className="text-5xl font-extrabold text-purple-600">{stats.totalUsers}</p>
              </div>
              <div className="bg-white p-6 rounded-2xl shadow-sm border-t-4 border-t-indigo-500">
                <p className="text-gray-500 text-sm font-bold uppercase mb-2">Communes</p>
                <p className="text-5xl font-extrabold text-indigo-600">{stats.totalCommunes}</p>
              </div>
              <div className="bg-white p-6 rounded-2xl shadow-sm border-t-4 border-t-orange-500">
                <p className="text-gray-500 text-sm font-bold uppercase mb-2">Comptes Mairie</p>
                <p className="text-5xl font-extrabold text-orange-500">{stats.totalMairies}</p>
              </div>
            </div>
          </div>
        )}

        {/* 2. GESTION DES ACCÈS (USERS) */}
        {activeTab === 'users' && (
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 animate-fade-in">
            <h2 className="text-xl font-bold text-gray-800 mb-6">👥 Supervision des comptes</h2>
            {loadingData ? <p>Chargement...</p> : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b">
                    <th className="p-4 text-sm font-bold text-gray-600">Utilisateur</th>
                    <th className="p-4 text-sm font-bold text-gray-600">Rôle / Commune</th>
                    <th className="p-4 text-sm font-bold text-gray-600">Statut</th>
                    <th className="p-4 text-sm font-bold text-gray-600 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {usersList.map(u => (
                    <tr key={u.id} className="hover:bg-gray-50">
                      <td className="p-4"><p className="font-bold">{u.nom_complet}</p><p className="text-sm text-gray-500">{u.email_utilisateur}</p></td>
                      <td className="p-4"><span className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs font-bold uppercase">{u.role}</span>{u.communes && <p className="text-sm mt-1">📍 {u.communes.nom}</p>}</td>
                      <td className="p-4">
                        <span className={`px-2 py-1 rounded text-xs font-bold border ${u.statut === 'actif' ? 'bg-green-50 text-green-700 border-green-200' : u.statut === 'bloque' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-yellow-50 text-yellow-700 border-yellow-200'}`}>{u.statut.toUpperCase()}</span>
                      </td>
                      <td className="p-4 flex justify-end gap-2">
                        {u.role !== 'super_admin' && (
                          <>
                            {u.statut !== 'actif' && <button onClick={() => handleUpdateStatus(u.id, 'actif')} className="px-3 py-1 bg-green-600 text-white rounded text-xs font-bold">Activer</button>}
                            {u.statut === 'actif' && <button onClick={() => handleUpdateStatus(u.id, 'bloque')} className="px-3 py-1 bg-orange-500 text-white rounded text-xs font-bold">Bloquer</button>}
                            <button onClick={() => handleResetPassword(u.id, u.nom_complet, u.role, u.communes?.nom)} className="px-3 py-1 bg-purple-100 text-purple-700 rounded text-xs font-bold">Mot de passe</button>
                            <button onClick={() => handleDeleteUser(u.id)} className="px-3 py-1 bg-red-100 text-red-700 rounded text-xs font-bold">Supprimer</button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* 3. COMMUNES (AVEC LE BOUTON SUPPRIMER) */}
        {activeTab === 'communes' && (
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 animate-fade-in">
            <h2 className="text-xl font-bold text-gray-800 mb-6">🏛️ Gestion des communes</h2>
            {loadingData ? <p>Chargement...</p> : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b">
                    <th className="p-4 text-sm font-bold text-gray-600">Nom</th>
                    <th className="p-4 text-sm font-bold text-gray-600">Bureau Principal</th>
                    <th className="p-4 text-sm font-bold text-gray-600 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {communesList.map(c => (
                    <tr key={c.id} className="hover:bg-gray-50">
                      <td className="p-4 font-bold text-gray-800">{c.nom}</td>
                      <td className="p-4 text-gray-600">{c.bureau_principal || '-'}</td>
                      <td className="p-4 text-right">
                        {/* 👇 BOUTON SUPPRIMER AJOUTÉ ICI */}
                        <button 
                          onClick={() => handleDeleteCommune(c.id, c.nom)} 
                          className="px-3 py-1 bg-red-100 text-red-700 rounded text-xs font-bold hover:bg-red-200 transition"
                        >
                          Supprimer
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* 4. LOGS (Journal d'activité groupé par jour) */}
        {activeTab === 'logs' && (
          <div className="space-y-6 animate-fade-in">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                📜 Journal d'activité
              </h2>
              <button onClick={fetchLogs} className="text-sm font-semibold text-blue-600 hover:underline flex items-center gap-1">
                🔄 Rafraîchir
              </button>
            </div>
            
            {loadingLogs ? (
              <div className="p-10 text-center text-gray-500">Chargement de l'historique...</div>
            ) : Object.keys(logsGroupedByDay).length === 0 ? (
              <div className="p-10 text-center text-gray-500 italic bg-gray-50 rounded-lg border border-gray-200">
                Aucune activité enregistrée pour le moment.
              </div>
            ) : (
              Object.entries(logsGroupedByDay).map(([date, logs]) => (
                <div key={date} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                  <div className="bg-gray-50 px-6 py-3 border-b border-gray-100 flex justify-between items-center">
                    <h3 className="font-bold text-gray-700 text-lg">{date}</h3>
                    <span className="text-xs font-semibold bg-blue-100 text-blue-700 px-2 py-1 rounded-full">{logs.length} activités</span>
                  </div>
                  
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-gray-100 text-sm text-gray-500">
                          <th className="p-4 font-semibold">Heure</th>
                          <th className="p-4 font-semibold">Utilisateur</th>
                          <th className="p-4 font-semibold">Action</th>
                          <th className="p-4 font-semibold">Détails / Durée</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {logs.map(log => {
                          const duration = log.action === 'Déconnexion' ? calculateSessionDuration(log.nom_complet, logs) : null;
                          
                          return (
                            <tr key={log.id} className="hover:bg-gray-50 transition text-sm">
                              <td className="p-4 text-gray-500 whitespace-nowrap">
                                {new Date(log.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                              </td>
                              <td className="p-4 font-bold text-gray-800">{log.nom_complet || 'Système'}</td>
                              <td className="p-4">
                                <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${
                                  log.action === 'Connexion' ? 'bg-green-100 text-green-700' : 
                                  log.action === 'Déconnexion' ? 'bg-orange-100 text-orange-700' :
                                  'bg-blue-100 text-blue-700'
                                }`}>
                                  {log.action}
                                </span>
                              </td>
                              <td className="p-4 text-gray-600">
                                {log.details}
                                {duration && (
                                  <span className="ml-2 font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                                    ⏱️ Session : {duration}
                                  </span>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* 5. PARAMÈTRES */}
        {activeTab === 'settings' && (
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 animate-fade-in">
            <h2 className="text-xl font-bold text-gray-800 mb-6">⚙️ Paramètres Système</h2>
            <div className="space-y-4 max-w-lg">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Nom de l'application</label>
                <input type="text" value="Kananga État Civil" disabled className="w-full px-4 py-2 bg-gray-100 border border-gray-300 rounded-lg text-gray-500 cursor-not-allowed" />
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">Email de contact</label>
                <input type="email" value="support@kananga.cd" disabled className="w-full px-4 py-2 bg-gray-100 border border-gray-300 rounded-lg text-gray-500 cursor-not-allowed" />
              </div>
              <p className="text-sm text-gray-500 italic mt-4">Les paramètres sont verrouillés pour cette version.</p>
            </div>
          </div>
        )}

      </div>
    </div>
  )
}