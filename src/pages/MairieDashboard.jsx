import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function MairieDashboard() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // Stats
  const [stats, setStats] = useState({
    totalActes: 0, enAttente: 0, valides: 0, rejetes: 0, imprime: 0, communes: []
  })

  // Navigation des vues
  const [vueActive, setVueActive] = useState('menu') 
  
  // Drill-down
  const [communeSelectionnee, setCommuneSelectionnee] = useState(null)
  const [actesCommune, setActesCommune] = useState([])
  const [loadingCommune, setLoadingCommune] = useState(false)

  // ===== ÉTATS ADMINISTRATION =====
  const [adminTab, setAdminTab] = useState('communes')
  const [adminData, setAdminData] = useState({ communes: [], users: [] })
  const [loadingAdmin, setLoadingAdmin] = useState(false)

  // Modale Commune
  const [showModalCommune, setShowModalCommune] = useState(false)
  const [formCommune, setFormCommune] = useState({ id: null, nom: '', district: 'Kananga', chefferie: 'Kananga', bureau_principal: '', bureau_secondaire: '' })
  const [savingCommune, setSavingCommune] = useState(false)

  // Modale Affectation
  const [showModalAffectation, setShowModalAffectation] = useState(false)
  const [userToAffect, setUserToAffect] = useState(null)
  const [newCommuneId, setNewCommuneId] = useState('')
  const [savingAffectation, setSavingAffectation] = useState(false)

  // ===== ÉTAT : MODALE DE CONFIRMATION GLOBALE =====
  const [confirmDialog, setConfirmDialog] = useState({ 
    show: false, title: '', message: '', action: null, color: 'blue' 
  })
  const [loadingConfirm, setLoadingConfirm] = useState(false)

  const navigate = useNavigate()

  // ===== SÉCURITÉ =====
  useEffect(() => {
    const storedUser = localStorage.getItem('kananga_user')
    if (!storedUser) { navigate('/login'); return }
    const parsed = JSON.parse(storedUser)
    if (parsed.role !== 'mairie' && parsed.role !== 'maire') { navigate('/login'); return }
    setUser(parsed)
  }, [navigate])

  useEffect(() => {
    if (!user) return
    fetchStats()
    if (vueActive === 'admin') fetchAdminData()
  }, [user, vueActive])

  // ===== CHARGEMENT STATS =====
  const fetchStats = async () => {
    setLoading(true)
    const { data: communesData, error: communesError } = await supabase.from('communes').select('id, nom').order('nom')
    if (communesError) { console.error(communesError); setLoading(false); return }

    const { data: actesData, error: actesError } = await supabase.from('actes').select('commune_id, statut, created_at')
    if (actesError) { console.error(actesError); setLoading(false); return }

    const totalActes = actesData.length
    const enAttente = actesData.filter(a => a.statut === 'en_attente').length
    const valides = actesData.filter(a => a.statut === 'valide' || a.statut === 'imprime').length
    const rejetes = actesData.filter(a => a.statut === 'rejete').length
    const imprime = actesData.filter(a => a.statut === 'imprime').length

    const communes = (communesData || []).map(c => {
      const actesC = actesData.filter(a => a.commune_id === c.id)
      return {
        id: c.id, nom: c.nom, total: actesC.length,
        actes: actesC.filter(a => a.statut === 'valide' || a.statut === 'imprime').length,
        attente: actesC.filter(a => a.statut === 'en_attente').length,
        rejete: actesC.filter(a => a.statut === 'rejete').length,
        imprime: actesC.filter(a => a.statut === 'imprime').length
      }
    })
    setStats({ totalActes, enAttente, valides, rejetes, imprime, communes })
    setLoading(false)
  }

  // ===== CHARGEMENT ADMIN =====
  const fetchAdminData = async () => {
    setLoadingAdmin(true)
    const { data: communesData } = await supabase.from('communes').select('*').order('nom')
    const { data: usersData } = await supabase.from('profiles').select('*, communes(nom)').in('role', ['bourgmestre', 'agent']).order('nom_complet')
    
    setAdminData({ 
      communes: communesData || [], 
      users: usersData || [] 
    })
    setLoadingAdmin(false)
  }

  // ===== ACTIONS ADMIN : COMMUNES =====
  const handleSaveCommune = async (e) => {
    e.preventDefault()
    setSavingCommune(true)
    if (formCommune.id) {
      await supabase.from('communes').update(formCommune).eq('id', formCommune.id)
    } else {
      await supabase.from('communes').insert([formCommune])
    }
    setSavingCommune(false)
    setShowModalCommune(false)
    fetchAdminData()
    fetchStats()
  }

  // ===== ACTIONS ADMIN : UTILISATEURS =====
  const askToggleActif = (u) => {
    const estActif = u.actif !== false;
    const actionTexte = estActif ? "Désactiver" : "Activer";
    
    setConfirmDialog({
      show: true,
      title: `${actionTexte} le compte`,
      message: `Voulez-vous vraiment ${estActif ? 'désactiver' : 'activer'} le compte de ${u.nom_complet} ? ${estActif ? 'Il ne pourra plus se connecter à l\'application.' : ''}`,
      color: estActif ? "orange" : "green",
      action: async () => {
        setLoadingConfirm(true)
        const nouvelEtat = !estActif;
        await supabase.from('profiles').update({ actif: nouvelEtat }).eq('id', u.id)
        setAdminData(prev => ({
          ...prev,
          users: prev.users.map(user => user.id === u.id ? { ...user, actif: nouvelEtat } : user)
        }))
        setLoadingConfirm(false)
        setConfirmDialog({ show: false })
        fetchAdminData()
      }
    })
  }

  // 👇 LOGIQUE D'AFFECTATION STRICTE (1 Seul Bourgmestre et 1 Seul Agent par commune)
  const handleAffecter = async (e) => {
    e.preventDefault()
    setSavingAffectation(true)

    try {
      // 1. Si on affecte un BOURGMESTRE ou un AGENT, on doit libérer la commune cible
      if (userToAffect.role === 'bourgmestre' || userToAffect.role === 'agent') {
        // On cherche s'il y a déjà une personne avec ce même rôle dans la commune de destination
        const { data: existingUser } = await supabase
          .from('profiles')
          .select('id, nom_complet')
          .eq('commune_id', newCommuneId)
          .eq('role', userToAffect.role)
          .neq('id', userToAffect.id)
          .single()

        // Si quelqu'un est trouvé, on le retire de sa commune (il passe à "Non affecté")
        if (existingUser) {
          await supabase
            .from('profiles')
            .update({ commune_id: null })
            .eq('id', existingUser.id)
        }
      }

      // 2. On affecte le nouvel utilisateur à la commune choisie
      await supabase
        .from('profiles')
        .update({ commune_id: newCommuneId })
        .eq('id', userToAffect.id)

      setSavingAffectation(false)
      setShowModalAffectation(false)
      fetchAdminData()
      
    } catch (error) {
      console.error("Erreur lors de l'affectation :", error)
      setSavingAffectation(false)
    }
  }

  // ===== ACTIONS AUTRES =====
  const handleSelectionnerCommune = async (commune) => {
    setCommuneSelectionnee(commune)
    setVueActive('detail_commune')
    setLoadingCommune(true)
    const { data, error } = await supabase.from('actes').select('id, numero_suivi, enfant_nom, enfant_prenom, statut, created_at').eq('commune_id', commune.id).order('created_at', { ascending: false }).limit(100)
    if (!error) setActesCommune(data || [])
    setLoadingCommune(false)
  }

  const retourVersMenu = () => {
    setVueActive('menu')
    setCommuneSelectionnee(null)
    setActesCommune([])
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

  const StatutBadge = ({ statut }) => {
    const styles = { en_attente: 'bg-yellow-100 text-yellow-700', valide: 'bg-green-100 text-green-700', rejete: 'bg-red-100 text-red-700', imprime: 'bg-blue-100 text-blue-700' }
    const labels = { en_attente: 'En attente', valide: 'Validé', rejete: 'Rejeté', imprime: 'Imprimé' }
    return <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${styles[statut] || 'bg-gray-100 text-gray-700'}`}>{labels[statut] || statut}</span>
  }

  if (loading && !user) return <div className="min-h-screen flex items-center justify-center text-gray-500">Chargement...</div>

  const tauxValidation = stats.totalActes > 0 ? Math.round((stats.valides / stats.totalActes) * 100) : 0
  const communesEnRetard = stats.communes.filter(c => c.attente > 10)

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      <header className="bg-blue-900 text-white p-4 shadow-md flex justify-between items-center sticky top-0 z-20 print:hidden">
        <div>
          <h1 className="text-xl font-bold">Espace Mairie Centrale</h1>
          <p className="text-blue-200 text-sm">Supervision des communes de Kananga</p>
        </div>
        <div className="flex items-center space-x-4">
          <span className="text-sm font-semibold">{user?.nom_complet}</span>
          <button onClick={handleLogout} className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg font-semibold transition">Déconnexion</button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full p-6 print:hidden mt-4">
        
        {/* ===== MENU PRINCIPAL ===== */}
        {vueActive === 'menu' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
            <div onClick={() => { setVueActive('choix_commune'); }} className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md hover:border-indigo-300 cursor-pointer transition flex flex-col items-center text-center group h-full">
              <div className="w-20 h-20 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path></svg>
              </div>
              <h2 className="text-xl font-bold text-gray-800 mb-2">Vision par Commune</h2>
              <p className="text-gray-500 text-sm">Consulter les statistiques d'une commune spécifique</p>
            </div>

            <div onClick={() => setVueActive('globale')} className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md hover:border-blue-300 cursor-pointer transition flex flex-col items-center text-center group h-full">
              <div className="w-20 h-20 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path></svg>
              </div>
              <h2 className="text-xl font-bold text-gray-800 mb-2">Supervision Globale</h2>
              <p className="text-gray-500 text-sm">Vue d'ensemble et graphiques de la ville</p>
            </div>

            <div onClick={() => setVueActive('alertes')} className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md hover:border-orange-300 cursor-pointer transition flex flex-col items-center text-center group h-full">
              <div className="w-20 h-20 bg-orange-50 text-orange-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition relative">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
                {communesEnRetard.length > 0 && (
                  <span className="absolute top-0 right-0 w-6 h-6 bg-red-500 text-white text-xs font-bold flex items-center justify-center rounded-full border-2 border-white">{communesEnRetard.length}</span>
                )}
              </div>
              <h2 className="text-xl font-bold text-gray-800 mb-2">Alertes de Supervision</h2>
              <p className="text-gray-500 text-sm">Détecter les communes en retard de traitement</p>
            </div>

            <div onClick={() => setVueActive('admin')} className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md hover:border-purple-300 cursor-pointer transition flex flex-col items-center text-center group h-full">
              <div className="w-20 h-20 bg-purple-50 text-purple-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
              </div>
              <h2 className="text-xl font-bold text-gray-800 mb-2">Gestion & Administration</h2>
              <p className="text-gray-500 text-sm">Gérer les communes, comptes et affectations</p>
            </div>
          </div>
        )}

        {/* ===== VUE : SUPERVISION GLOBALE ===== */}
        {vueActive === 'globale' && (
          <div className="animate-fade-in space-y-8">
            <button onClick={retourVersMenu} className="text-blue-600 font-semibold mb-2 flex items-center gap-1 hover:underline">&larr; Retour en arrière</button>
            <h2 className="text-2xl font-bold text-gray-800 mb-4">📊 Supervision Globale</h2>
            
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 border-t-4 border-t-blue-500">
                <p className="text-gray-500 text-sm font-semibold mb-1">Total actes</p><p className="text-4xl font-bold text-blue-900">{stats.totalActes}</p>
              </div>
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 border-t-4 border-t-orange-400">
                <p className="text-gray-500 text-sm font-semibold mb-1">En attente</p><p className="text-4xl font-bold text-orange-500">{stats.enAttente}</p>
              </div>
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 border-t-4 border-t-green-500">
                <p className="text-gray-500 text-sm font-semibold mb-1">Validés</p><p className="text-4xl font-bold text-green-600">{stats.valides}</p>
              </div>
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 border-t-4 border-t-red-500">
                <p className="text-gray-500 text-sm font-semibold mb-1">Rejetés</p><p className="text-4xl font-bold text-red-600">{stats.rejetes}</p>
              </div>
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 border-t-4 border-t-gray-500">
                <p className="text-gray-500 text-sm font-semibold mb-1">Imprimés</p><p className="text-4xl font-bold text-gray-700">{stats.imprime}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <h3 className="font-bold text-gray-800 mb-6">Répartition globale des actes</h3>
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm mb-1 font-semibold"><span className="text-gray-700">En attente</span><span className="text-orange-500">{stats.totalActes > 0 ? Math.round((stats.enAttente / stats.totalActes) * 100) : 0}%</span></div>
                    <div className="w-full bg-gray-100 rounded-full h-4"><div className="bg-orange-400 h-4 rounded-full" style={{ width: `${stats.totalActes > 0 ? (stats.enAttente / stats.totalActes) * 100 : 0}%` }}></div></div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1 font-semibold"><span className="text-gray-700">Validés</span><span className="text-green-600">{stats.totalActes > 0 ? Math.round((stats.valides / stats.totalActes) * 100) : 0}%</span></div>
                    <div className="w-full bg-gray-100 rounded-full h-4"><div className="bg-green-500 h-4 rounded-full" style={{ width: `${stats.totalActes > 0 ? (stats.valides / stats.totalActes) * 100 : 0}%` }}></div></div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1 font-semibold"><span className="text-gray-700">Rejetés</span><span className="text-red-500">{stats.totalActes > 0 ? Math.round((stats.rejetes / stats.totalActes) * 100) : 0}%</span></div>
                    <div className="w-full bg-gray-100 rounded-full h-4"><div className="bg-red-400 h-4 rounded-full" style={{ width: `${stats.totalActes > 0 ? (stats.rejetes / stats.totalActes) * 100 : 0}%` }}></div></div>
                  </div>
                </div>
              </div>
              <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <h3 className="font-bold text-gray-800 mb-6">Volume d'actes par commune</h3>
                <div className="space-y-4">
                  {stats.communes.map(c => {
                    const maxTotal = Math.max(...stats.communes.map(cx => cx.total), 1);
                    return (
                      <div key={c.id}>
                        <div className="flex justify-between text-sm mb-1 font-semibold"><span className="text-gray-700">{c.nom}</span><span className="text-blue-600">{c.total} actes</span></div>
                        <div className="w-full bg-gray-100 rounded-full h-3"><div className="bg-blue-500 h-3 rounded-full" style={{ width: `${(c.total / maxTotal) * 100}%` }}></div></div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===== VUE : ADMINISTRATION ===== */}
        {vueActive === 'admin' && (
          <div className="animate-fade-in">
            <button onClick={retourVersMenu} className="text-blue-600 font-semibold mb-4 flex items-center gap-1 hover:underline">&larr; Retour au menu</button>
            <h2 className="text-2xl font-bold text-gray-800 mb-6">⚙️ Gestion & Administration</h2>
            
            <div className="flex border-b border-gray-200 mb-6 bg-white rounded-t-xl overflow-hidden shadow-sm">
              {[
                { key: 'communes', label: '🏛️ Communes' },
                { key: 'bourgmestres', label: '👔 Bourgmestres' },
                { key: 'agents', label: '👮 Agents' }
              ].map(tab => (
                <button key={tab.key} onClick={() => setAdminTab(tab.key)}
                  className={`flex-1 py-4 font-bold text-sm transition ${adminTab === tab.key ? 'text-blue-700 border-b-2 border-blue-600 bg-blue-50' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'}`}>
                  {tab.label}
                </button>
              ))}
            </div>

            {loadingAdmin ? (
               <div className="text-center p-10 text-gray-500">Chargement des données...</div>
            ) : (
              <>
                {adminTab === 'communes' && (
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="p-4 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
                      <h3 className="font-bold text-gray-800">Liste des communes</h3>
                      <button onClick={() => { setFormCommune({ id: null, nom: '', district: 'Kananga', chefferie: 'Kananga', bureau_principal: '', bureau_secondaire: '' }); setShowModalCommune(true); }} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-semibold text-sm transition">
                        + Ajouter une commune
                      </button>
                    </div>
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gray-100 text-gray-600 text-sm border-b">
                          <th className="p-4 font-semibold">Nom de la commune</th>
                          <th className="p-4 font-semibold">Bureau Principal</th>
                          <th className="p-4 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {adminData.communes.map(c => (
                          <tr key={c.id} className="border-b hover:bg-gray-50">
                            <td className="p-4 font-bold text-gray-800">{c.nom}</td>
                            <td className="p-4 text-gray-600">{c.bureau_principal || '-'}</td>
                            <td className="p-4 text-right">
                              <button onClick={() => { setFormCommune(c); setShowModalCommune(true); }} className="text-blue-600 hover:underline text-sm font-semibold px-3 py-1 bg-blue-50 rounded transition hover:bg-blue-100">Modifier</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {(adminTab === 'bourgmestres' || adminTab === 'agents') && (
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="p-4 border-b border-gray-200 bg-gray-50">
                      <h3 className="font-bold text-gray-800">Liste des {adminTab === 'bourgmestres' ? 'Bourgmestres' : 'Agents'}</h3>
                    </div>
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gray-100 text-gray-600 text-sm border-b">
                          <th className="p-4 font-semibold">Nom complet</th>
                          <th className="p-4 font-semibold">Commune actuelle</th>
                          <th className="p-4 font-semibold">Statut du compte</th>
                          <th className="p-4 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {adminData.users.filter(u => u.role === (adminTab === 'bourgmestres' ? 'bourgmestre' : 'agent')).map(u => (
                          <tr key={u.id} className="border-b hover:bg-gray-50">
                            <td className="p-4 font-medium text-gray-800">{u.nom_complet}</td>
                            <td className="p-4 text-blue-700 font-semibold">{u.communes?.nom || 'Non affecté'}</td>
                            <td className="p-4">
                              <span className={`px-2 py-1 rounded text-xs font-bold ${u.actif === false ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                                {u.actif === false ? 'Désactivé' : 'Actif'}
                              </span>
                            </td>
                            <td className="p-4 text-right space-x-3">
                              <button onClick={() => { setUserToAffect(u); setNewCommuneId(u.commune_id || ''); setShowModalAffectation(true); }} className="text-indigo-600 hover:underline text-sm font-semibold">Affecter</button>
                              <button onClick={() => askToggleActif(u)} className={`${u.actif === false ? 'text-green-600' : 'text-orange-600'} hover:underline text-sm font-semibold`}>
                                {u.actif === false ? 'Activer' : 'Désactiver'}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ===== VUE : CHOIX COMMUNE ===== */}
        {vueActive === 'choix_commune' && (
          <div className="animate-fade-in">
            <button onClick={retourVersMenu} className="text-blue-600 font-semibold mb-4 flex items-center gap-1 hover:underline">&larr; Retour au menu</button>
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Choisir une commune</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">
              {stats.communes.map(c => (
                <div key={c.id} onClick={() => handleSelectionnerCommune(c)} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-200 hover:shadow-lg hover:border-blue-400 cursor-pointer transition-all group">
                  <h3 className="text-xl font-bold text-gray-800 mb-3 group-hover:text-blue-700">{c.nom}</h3>
                  <p className="text-sm text-gray-500">{c.total} actes enregistrés</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ===== VUE : DÉTAIL COMMUNE ===== */}
        {vueActive === 'detail_commune' && communeSelectionnee && (
          <div className="animate-fade-in">
            <button onClick={() => setVueActive('choix_commune')} className="text-blue-600 font-semibold mb-4 flex items-center gap-1 hover:underline">&larr; Retour aux communes</button>
            <div className="bg-gradient-to-br from-blue-600 to-blue-800 text-white p-6 rounded-2xl shadow-lg mb-6">
              <h2 className="text-3xl font-bold mb-1">{communeSelectionnee.nom}</h2>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
              <div className="bg-white p-6 rounded-xl border-t-4 border-t-blue-500 shadow-sm"><p className="text-gray-500 text-sm font-semibold">Total</p><p className="text-3xl font-bold text-blue-900">{communeSelectionnee.total}</p></div>
              <div className="bg-white p-6 rounded-xl border-t-4 border-t-orange-400 shadow-sm"><p className="text-gray-500 text-sm font-semibold">En attente</p><p className="text-3xl font-bold text-orange-500">{communeSelectionnee.attente}</p></div>
              <div className="bg-white p-6 rounded-xl border-t-4 border-t-green-500 shadow-sm"><p className="text-gray-500 text-sm font-semibold">Validés</p><p className="text-3xl font-bold text-green-600">{communeSelectionnee.actes}</p></div>
              <div className="bg-white p-6 rounded-xl border-t-4 border-t-red-500 shadow-sm"><p className="text-gray-500 text-sm font-semibold">Rejetés</p><p className="text-3xl font-bold text-red-600">{communeSelectionnee.rejete}</p></div>
              <div className="bg-white p-6 rounded-xl border-t-4 border-t-gray-500 shadow-sm"><p className="text-gray-500 text-sm font-semibold">Imprimés</p><p className="text-3xl font-bold text-gray-700">{communeSelectionnee.imprime}</p></div>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-4 border-b border-gray-200 bg-gray-50"><h3 className="font-bold text-gray-800">100 derniers actes</h3></div>
              {loadingCommune ? <div className="p-10 text-center">Chargement...</div> : actesCommune.length === 0 ? <div className="p-10 text-center text-gray-500">Aucun acte.</div> : (
                <table className="w-full text-left border-collapse">
                  <thead><tr className="bg-gray-100 text-gray-600 text-sm border-b"><th className="p-3">N° Suivi</th><th className="p-3">Enfant</th><th className="p-3">Statut</th><th className="p-3">Date</th></tr></thead>
                  <tbody>
                    {actesCommune.map(a => (
                      <tr key={a.id} className="border-b hover:bg-gray-50">
                        <td className="p-3 font-mono font-semibold text-blue-800">{a.numero_suivi}</td>
                        <td className="p-3 font-medium">{a.enfant_nom?.toUpperCase()} {a.enfant_prenom}</td>
                        <td className="p-3"><StatutBadge statut={a.statut} /></td>
                        <td className="p-3 text-sm text-gray-500">{new Date(a.created_at).toLocaleDateString('fr-FR')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* ===== VUE : ALERTES DE SUPERVISION ===== */}
        {vueActive === 'alertes' && (
          <div className="animate-fade-in">
            <button onClick={retourVersMenu} className="text-blue-600 font-semibold mb-4 flex items-center gap-1 hover:underline">&larr; Retour au menu</button>
            <h2 className="text-2xl font-bold text-gray-800 mb-6">🚨 Alertes de Supervision</h2>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              {communesEnRetard.length === 0 ? (
                <div className="flex items-center gap-3 text-green-700"><span className="text-3xl">✅</span><p className="font-semibold text-lg">Toutes les communes sont à jour.</p></div>
              ) : (
                <div className="space-y-4">
                  {communesEnRetard.map(c => (
                    <div key={c.id} className="flex items-center justify-between bg-orange-50 border border-orange-200 p-4 rounded-xl">
                      <div className="flex items-center gap-3"><span className="text-2xl">⚠️</span><div><p className="font-bold text-orange-800 text-lg">{c.nom}</p><p className="text-sm text-orange-700">{c.attente} actes en attente</p></div></div>
                      <button onClick={() => handleSelectionnerCommune(c)} className="px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-lg transition">Voir les détails</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* ===== MODALE : AJOUTER/MODIFIER UNE COMMUNE ===== */}
      {showModalCommune && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-blue-900 text-white p-4 flex justify-between items-center">
              <h3 className="font-bold text-lg">{formCommune.id ? 'Modifier la commune' : 'Nouvelle commune'}</h3>
              <button onClick={() => setShowModalCommune(false)} className="text-blue-200 hover:text-white text-2xl">&times;</button>
            </div>
            <form onSubmit={handleSaveCommune} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nom de la commune</label>
                <input type="text" required value={formCommune.nom} onChange={e => setFormCommune({...formCommune, nom: e.target.value})} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Bureau Principal</label>
                <input type="text" value={formCommune.bureau_principal} onChange={e => setFormCommune({...formCommune, bureau_principal: e.target.value})} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setShowModalCommune(false)} className="px-4 py-2 text-gray-600 font-semibold hover:bg-gray-100 rounded-lg">Annuler</button>
                <button type="submit" disabled={savingCommune} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-bold disabled:opacity-50">
                  {savingCommune ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===== MODALE : AFFECTATION UTILISATEUR ===== */}
      {showModalAffectation && userToAffect && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-indigo-900 text-white p-4 flex justify-between items-center">
              <h3 className="font-bold text-lg">Affecter / Muter</h3>
              <button onClick={() => setShowModalAffectation(false)} className="text-indigo-200 hover:text-white text-2xl">&times;</button>
            </div>
            <form onSubmit={handleAffecter} className="p-6 space-y-4">
              <p className="text-gray-600 mb-4">Vous allez changer la commune de <strong>{userToAffect.nom_complet}</strong>.</p>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nouvelle commune</label>
                <select required value={newCommuneId} onChange={e => setNewCommuneId(e.target.value)} className="w-full px-4 py-2 border rounded-lg bg-white focus:ring-2 focus:ring-indigo-500 outline-none">
                  <option value="">-- Choisir une commune --</option>
                  {adminData.communes.map(c => (
                    <option key={c.id} value={c.id}>{c.nom}</option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setShowModalAffectation(false)} className="px-4 py-2 text-gray-600 font-semibold hover:bg-gray-100 rounded-lg">Annuler</button>
                <button type="submit" disabled={savingAffectation} className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-lg font-bold disabled:opacity-50">
                  {savingAffectation ? 'Affectation...' : 'Confirmer la mutation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===== MODALE DE CONFIRMATION GLOBALE ===== */}
      {confirmDialog.show && (
        <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden animate-fade-in">
            <div className={`p-4 text-white font-bold text-lg ${
              confirmDialog.color === 'red' ? 'bg-red-600' : 
              confirmDialog.color === 'orange' ? 'bg-orange-500' : 
              confirmDialog.color === 'green' ? 'bg-green-600' : 'bg-blue-600'
            }`}>
              {confirmDialog.title}
            </div>
            <div className="p-6">
              <p className="text-gray-700 mb-6">{confirmDialog.message}</p>
              <div className="flex justify-end gap-3">
                <button 
                  onClick={() => setConfirmDialog({ show: false })}
                  disabled={loadingConfirm}
                  className="px-4 py-2 text-gray-600 font-semibold hover:bg-gray-100 rounded-lg transition"
                >
                  Annuler
                </button>
                <button 
                  onClick={confirmDialog.action}
                  disabled={loadingConfirm}
                  className={`px-6 py-2 text-white rounded-lg font-bold transition shadow-sm disabled:opacity-50 ${
                    confirmDialog.color === 'red' ? 'bg-red-600 hover:bg-red-700' : 
                    confirmDialog.color === 'orange' ? 'bg-orange-500 hover:bg-orange-600' : 
                    confirmDialog.color === 'green' ? 'bg-green-600 hover:bg-green-700' : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {loadingConfirm ? 'En cours...' : 'Confirmer'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}