import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import ActePrint from './ActePrint'

export default function AgentDashboard() {
  const [user, setUser] = useState(null)
  const [nomCommune, setNomCommune] = useState('Chargement...')
  const [vueActive, setVueActive] = useState('menu') 
  
  const [searchTerm, setSearchTerm] = useState('')
  const [recherche, setRecherche] = useState(null)
  const [error, setError] = useState(null)
  
  const [dossiers, setDossiers] = useState([])
  const [filtre, setFiltre] = useState('en_attente') 
  const [loading, setLoading] = useState(false)
  
  const [periodeStats, setPeriodeStats] = useState('jour')
  const [dateStats, setDateStats] = useState(new Date().toISOString().split('T')[0])
  const [stats, setStats] = useState({ total: 0, attente: 0, rejete: 0, valide: 0, imprime: 0 })
  const [loadingStats, setLoadingStats] = useState(false)

  const [showPrint, setShowPrint] = useState(false)
  const navigate = useNavigate()

  const [editingActe, setEditingActe] = useState(null)
  const [editForm, setEditForm] = useState({})
  const [savingEdit, setSavingEdit] = useState(false)

  useEffect(() => {
    const storedUser = localStorage.getItem('kananga_user')
    if (!storedUser) {
      navigate('/login')
      return
    }
    const parsedUser = JSON.parse(storedUser)
    setUser(parsedUser)

    async function fetchCommune() {
      if (parsedUser.commune_id) {
        const { data, error } = await supabase.from('communes').select('nom').eq('id', parsedUser.commune_id).single()
        if (!error && data) setNomCommune(data.nom)
        else setNomCommune('Inconnue')
      } else {
        setNomCommune('Non assignée')
      }
    }
    fetchCommune()
  }, [navigate])

  // Charger les dossiers de la liste
  useEffect(() => {
    if (vueActive !== 'liste' || !user?.commune_id) return

    async function fetchDossiers() {
      setLoading(true)
      let query = supabase.from('actes').select('*').eq('commune_id', user.commune_id).eq('statut', filtre).order('created_at', { ascending: false })
      const { data, error } = await query
      if (!error) setDossiers(data || [])
      setLoading(false)
    }
    fetchDossiers()
  }, [user, filtre, vueActive])

  // Stats
  useEffect(() => {
    if (vueActive !== 'stats' || !user?.commune_id) return
    async function fetchStats() {
      setLoadingStats(true)
      const baseDate = new Date(dateStats)
      let startDate, endDate
      if (periodeStats === 'jour') {
        startDate = new Date(baseDate); startDate.setHours(0, 0, 0, 0)
        endDate = new Date(baseDate); endDate.setHours(23, 59, 59, 999)
      } else if (periodeStats === 'semaine') {
        const day = baseDate.getDay() || 7
        startDate = new Date(baseDate); startDate.setDate(baseDate.getDate() - day + 1); startDate.setHours(0, 0, 0, 0)
        endDate = new Date(startDate); endDate.setDate(startDate.getDate() + 6); endDate.setHours(23, 59, 59, 999)
      } else if (periodeStats === 'mois') {
        startDate = new Date(baseDate.getFullYear(), baseDate.getMonth(), 1, 0, 0, 0)
        endDate = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 0, 23, 59, 59, 999)
      }
      const { data, error } = await supabase.from('actes').select('statut').eq('commune_id', user.commune_id).gte('created_at', startDate.toISOString()).lte('created_at', endDate.toISOString())
      if (!error && data) {
        setStats({ total: data.length, attente: data.filter(d => d.statut === 'en_attente').length, rejete: data.filter(d => d.statut === 'rejete').length, valide: data.filter(d => d.statut === 'valide').length, imprime: data.filter(d => d.statut === 'imprime').length })
      }
      setLoadingStats(false)
    }
    fetchStats()
  }, [user, dateStats, periodeStats, vueActive])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    localStorage.removeItem('kananga_user')
    navigate('/login')
  }

  const handleSearch = async (e) => {
    e.preventDefault()
    setError(null); setRecherche(null)
    if (!searchTerm) return
    setLoading(true)
    const { data, error } = await supabase.from('actes').select(`*, communes ( nom, district, chefferie, bureau_principal, bureau_secondaire, profiles ( nom_complet, role ) )`).eq('numero_suivi', searchTerm.toUpperCase()).eq('commune_id', user.commune_id).single()
    if (error || !data) setError("Aucun dossier trouvé.")
    else { setRecherche(data); setVueActive('details') }
    setLoading(false)
  }

  // 🛠️ CETTE FONCTION CORRIGE LE BUG DU BOUTON "VOIR DÉTAILS"
  const handleVoirDetails = async (dossierId) => {
    setLoading(true)
    // On va chercher les vraies infos complètes (avec communes et documents)
    const { data, error } = await supabase.from('actes').select(`
        *, communes ( nom, district, chefferie, bureau_principal, bureau_secondaire, profiles ( nom_complet, role ) )
      `).eq('id', dossierId).single()
    
    if (data) {
      setRecherche(data)
      setVueActive('details')
    }
    setLoading(false)
  }

  const retourVersMenu = () => { setVueActive('menu'); setRecherche(null); setSearchTerm(''); setError(null) }
  const retourVersListe = () => { setVueActive('liste'); setRecherche(null); setSearchTerm(''); setError(null) }

  const handleClosePrint = async () => {
    setShowPrint(false)
    if (recherche && recherche.statut === 'valide') {
      await supabase.from('actes').update({ statut: 'imprime' }).eq('id', recherche.id)
      if (filtre === 'valide') {
        const { data } = await supabase.from('actes').select('*').eq('commune_id', user.commune_id).eq('statut', 'valide').order('created_at', { ascending: false })
        setDossiers(data || [])
      }
    }
  }

  const openEditModal = (acte) => { setEditingActe(acte); setEditForm({ ...acte }) }

  const handleSaveEdit = async () => {
    setSavingEdit(true)
    await supabase.from('actes').update({
      enfant_nom: editForm.enfant_nom, enfant_prenom: editForm.enfant_prenom, enfant_date_naissance: editForm.enfant_date_naissance,
      enfant_lieu_naissance: editForm.enfant_lieu_naissance, enfant_sexe: editForm.enfant_sexe, pere_nom: editForm.pere_nom,
      mere_nom: editForm.mere_nom, declarant_nom: editForm.declarant_nom, declarant_qualite: editForm.declarant_qualite,
      statut: 'en_attente', motif_rejet: null
    }).eq('id', editingActe.id)
    setEditingActe(null)
    const { data } = await supabase.from('actes').select('*').eq('commune_id', user.commune_id).eq('statut', filtre)
    setDossiers(data || [])
    setSavingEdit(false)
  }

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      {showPrint && recherche && <ActePrint acte={recherche} onClose={handleClosePrint} />}

      <header className="bg-blue-900 text-white p-4 shadow-md flex justify-between items-center print:hidden sticky top-0 z-20">
        <div>
          <h1 className="text-xl font-bold">Espace Agent de l'État Civil</h1>
          <p className="text-blue-200 text-sm">Commune : {nomCommune}</p>
        </div>
        <div className="flex items-center space-x-4">
          <span className="text-sm font-semibold">{user?.nom_complet}</span>
          <button onClick={handleLogout} className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg font-semibold transition">Déconnexion</button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full p-6 print:hidden">
        
        {/* MENU PRINCIPAL */}
        {vueActive === 'menu' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8 animate-fade-in">
            <div onClick={() => navigate('/agent/nouveau')} className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md hover:border-blue-300 cursor-pointer transition flex flex-col items-center text-center group h-full">
              <div className="w-20 h-20 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition"><svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"></path></svg></div>
              <h2 className="text-xl font-bold text-gray-800 mb-2">Nouveau Dossier</h2>
            </div>
            <div onClick={() => setVueActive('recherche')} className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md hover:border-green-300 cursor-pointer transition flex flex-col items-center text-center group h-full">
              <div className="w-20 h-20 bg-green-50 text-green-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition"><svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg></div>
              <h2 className="text-xl font-bold text-gray-800 mb-2">Imprimer un Acte</h2>
            </div>
            <div onClick={() => setVueActive('liste')} className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md hover:border-yellow-300 cursor-pointer transition flex flex-col items-center text-center group h-full">
              <div className="w-20 h-20 bg-yellow-50 text-yellow-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition"><svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg></div>
              <h2 className="text-xl font-bold text-gray-800 mb-2">Suivi des Dossiers</h2>
            </div>
            <div onClick={() => setVueActive('stats')} className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md hover:border-purple-300 cursor-pointer transition flex flex-col items-center text-center group h-full">
              <div className="w-20 h-20 bg-purple-50 text-purple-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition"><svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path></svg></div>
              <h2 className="text-xl font-bold text-gray-800 mb-2">Statistiques</h2>
            </div>
          </div>
        )}

        {/* VUE STATISTIQUES */}
        {vueActive === 'stats' && (
          <div className="mt-4 animate-fade-in space-y-6">
            <button onClick={retourVersMenu} className="text-blue-600 font-semibold mb-2 flex items-center gap-1 hover:underline">&larr; Retour en arrière</button>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 flex flex-col md:flex-row justify-between items-center gap-4">
              <div className="flex bg-gray-100 p-1 rounded-lg">
                {['jour', 'semaine', 'mois'].map(p => (
                  <button key={p} onClick={() => setPeriodeStats(p)} className={`px-4 py-2 rounded-md text-sm font-bold transition ${periodeStats === p ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
                    {p === 'jour' ? "Aujourd'hui" : p === 'semaine' ? 'Cette semaine' : 'Ce mois-ci'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <label className="font-semibold text-gray-700 text-sm">Date de référence :</label>
                <input type="date" value={dateStats} onChange={(e) => setDateStats(e.target.value)} className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
              </div>
            </div>
            {loadingStats ? (
              <div className="text-center p-10 text-gray-500">Calcul des statistiques...</div>
            ) : (
              <>
                <div className="bg-blue-600 text-white p-6 rounded-xl shadow-md flex justify-between items-center">
                  <div><p className="text-blue-200 uppercase tracking-wider font-semibold text-sm">Total des dossiers</p><p className="text-4xl font-bold">{stats.total}</p></div>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 border-t-4 border-t-yellow-400"><p className="text-gray-500 text-sm font-semibold mb-1">En attente</p><p className="text-3xl font-bold text-yellow-600">{stats.attente}</p></div>
                  <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 border-t-4 border-t-red-400"><p className="text-gray-500 text-sm font-semibold mb-1">Rejetés</p><p className="text-3xl font-bold text-red-600">{stats.rejete}</p></div>
                  <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 border-t-4 border-t-green-400"><p className="text-gray-500 text-sm font-semibold mb-1">Validés</p><p className="text-3xl font-bold text-green-600">{stats.valide}</p></div>
                  <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 border-t-4 border-t-gray-400"><p className="text-gray-500 text-sm font-semibold mb-1">Imprimés</p><p className="text-3xl font-bold text-gray-700">{stats.imprime}</p></div>
                </div>
              </>
            )}
          </div>
        )}

        {/* VUE RECHERCHE */}
        {vueActive === 'recherche' && (
          <div className="mt-4 animate-fade-in">
            <button onClick={retourVersMenu} className="text-blue-600 font-semibold mb-6 flex items-center gap-1 hover:underline">&larr; Retour en arrière</button>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
              <h2 className="text-xl font-bold text-gray-800 mb-2">Rechercher un acte</h2>
              <form onSubmit={handleSearch} className="flex gap-4">
                <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="EX: LUK-4809" className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none uppercase font-mono" />
                <button type="submit" disabled={loading} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-semibold transition disabled:opacity-50">{loading ? 'Recherche...' : 'Rechercher'}</button>
              </form>
              {error && <div className="mt-4 p-3 bg-red-100 text-red-700 rounded-lg text-sm">{error}</div>}
            </div>
          </div>
        )}

        {/* 🛠️ VUE DÉTAILS CORRIGÉE */}
        {vueActive === 'details' && recherche && (
          <div className="mt-4 animate-fade-in">
            <button onClick={retourVersListe} className="text-blue-600 font-semibold mb-6 flex items-center gap-1 hover:underline">&larr; Retour à la liste</button>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden max-w-2xl mx-auto">
              <div className="bg-gray-50 p-6 border-b flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-gray-800">Détails du dossier</h2>
                  <p className="text-gray-500 font-mono text-sm">{recherche.numero_suivi}</p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                    recherche.statut === 'valide' ? 'bg-green-100 text-green-700' : 
                    recherche.statut === 'en_attente' ? 'bg-yellow-100 text-yellow-700' : 
                    recherche.statut === 'rejete' ? 'bg-red-100 text-red-700' :
                    'bg-blue-100 text-blue-700'
                  }`}>{recherche.statut.replace('_', ' ')}</span>
              </div>
              
              <div className="p-6 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-blue-800 uppercase tracking-wider mb-2">Informations de l'enfant</h3>
                  <p><span className="text-gray-500 text-sm">Nom complet :</span> <span className="font-semibold">{recherche.enfant_nom?.toUpperCase()} {recherche.enfant_prenom}</span></p>
                  <p><span className="text-gray-500 text-sm">Né(e) le :</span> {new Date(recherche.enfant_date_naissance).toLocaleDateString('fr-FR')} à {recherche.enfant_lieu_naissance}</p>
                  <p><span className="text-gray-500 text-sm">Sexe :</span> {recherche.enfant_sexe === 'M' ? 'Masculin' : 'Féminin'}</p>
                </div>
                <div className="border-t pt-4">
                  <h3 className="text-sm font-bold text-blue-800 uppercase tracking-wider mb-2">Parents</h3>
                  <p><span className="text-gray-500 text-sm">Père :</span> {recherche.pere_nom || 'Non renseigné'}</p>
                  <p><span className="text-gray-500 text-sm">Mère :</span> {recherche.mere_nom || 'Non renseignée'}</p>
                </div>
                <div className="border-t pt-4">
                  <h3 className="text-sm font-bold text-blue-800 uppercase tracking-wider mb-2">Document Justificatif</h3>
                  {recherche.document_url ? (
                    <a href={recherche.document_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 bg-blue-50 text-blue-700 px-4 py-2 rounded-lg font-semibold hover:bg-blue-100 transition">👁️ Ouvrir le document (Certificat)</a>
                  ) : (
                    <p className="text-gray-500 text-sm italic">Aucun document joint.</p>
                  )}
                </div>
              </div>

              <div className="bg-gray-50 p-4 border-t flex justify-end">
                <button onClick={retourVersListe} className="px-4 py-2 bg-white border border-gray-300 rounded-lg text-gray-700 font-semibold hover:bg-gray-50">Fermer</button>
              </div>
            </div>
          </div>
        )}

        {/* VUE LISTE */}
        {vueActive === 'liste' && (
          <div className="animate-fade-in space-y-6">
            <button onClick={retourVersMenu} className="text-blue-600 font-semibold mb-2 flex items-center gap-1 hover:underline">&larr; Retour en arrière</button>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <form onSubmit={handleSearch} className="flex gap-2 flex-1 max-w-md">
                <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Rechercher par n° (ex: LUK-7193)" className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none uppercase font-mono" />
                <button type="submit" disabled={loading} className="bg-gray-800 hover:bg-gray-900 text-white px-4 py-2 rounded-lg font-semibold transition">Chercher</button>
              </form>
              <button onClick={() => navigate('/agent/nouveau')} className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg font-bold transition shadow-sm flex items-center gap-2 whitespace-nowrap">➕ Nouveau Dossier</button>
            </div>
            {error && <div className="p-3 bg-red-100 text-red-700 rounded-lg text-sm">{error}</div>}
            
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="flex border-b border-gray-200 bg-gray-50 overflow-x-auto">
                {['en_attente', 'rejete', 'valide', 'imprime'].map(f => (
                  <button key={f} onClick={() => setFiltre(f)} className={`px-6 py-4 text-sm font-bold transition flex-1 whitespace-nowrap ${filtre === f ? (f === 'en_attente' ? 'text-blue-700 border-b-2 border-blue-600 bg-white' : f === 'rejete' ? 'text-red-700 border-b-2 border-red-600 bg-white' : f === 'valide' ? 'text-green-700 border-b-2 border-green-600 bg-white' : 'text-gray-800 border-b-2 border-gray-800 bg-white') : 'text-gray-500 hover:text-gray-700'}`}>
                    {f === 'en_attente' ? '⏳ En attente' : f === 'rejete' ? '❌ Rejetés' : f === 'valide' ? '✅ Validé' : '🗄️ Dossiers Classés'}
                  </button>
                ))}
              </div>
              <div className="p-0">
                {loading ? (
                  <div className="p-10 text-center text-gray-500">Chargement...</div>
                ) : dossiers.length === 0 ? (
                  <div className="p-10 text-center text-gray-500 flex flex-col items-center">
                    <svg className="w-16 h-16 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                    <p>Aucun dossier dans cette catégorie.</p>
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-100 text-gray-600 text-sm uppercase tracking-wider border-b border-gray-200">
                        <th className="p-4 font-semibold">N° Suivi</th>
                        <th className="p-4 font-semibold">Enfant</th>
                        <th className="p-4 font-semibold">Date</th>
                        <th className="p-4 font-semibold">Document</th>
                        <th className="p-4 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {dossiers.map((dossier) => (
                        <tr key={dossier.id} className="hover:bg-gray-50 transition">
                          <td className="p-4 font-mono font-semibold text-gray-800">{dossier.numero_suivi}</td>
                          <td className="p-4 font-medium text-gray-700">{dossier.enfant_nom} {dossier.enfant_prenom}</td>
                          <td className="p-4 text-sm text-gray-500">{new Date(dossier.created_at).toLocaleDateString('fr-FR')}</td>
                          <td className="p-4">
                            {dossier.document_url ? (
                              <a href={dossier.document_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800 text-sm font-semibold flex items-center gap-1">👁️ Voir</a>
                            ) : (<span className="text-gray-400 text-sm">-</span>)}
                          </td>
                          <td className="p-4 text-right">
                            {dossier.statut === 'valide' ? (
                              <button onClick={async () => {
                                  const { data } = await supabase.from('actes').select(`*, communes ( nom, district, chefferie, bureau_principal, bureau_secondaire, profiles ( nom_complet, role ) )`).eq('id', dossier.id).single()
                                  if (data) { setRecherche(data); setShowPrint(true) }
                                }} className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-semibold transition">🖨️ Imprimer</button>
                            ) : dossier.statut === 'imprime' ? (
                              <button onClick={async () => {
                                  const { data } = await supabase.from('actes').select(`*, communes ( nom, district, chefferie, bureau_principal, bureau_secondaire, profiles ( nom_complet, role ) )`).eq('id', dossier.id).single()
                                  if (data) { setRecherche(data); setShowPrint(true) }
                                }} className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-semibold transition">Duplicata</button>
                            ) : dossier.statut === 'rejete' ? (
                              <button onClick={() => openEditModal(dossier)} className="bg-orange-100 text-orange-700 hover:bg-orange-200 px-4 py-2 rounded-lg text-sm font-semibold transition">✏️ Modifier</button>
                            ) : (
                              <button onClick={() => handleVoirDetails(dossier.id)} className="text-blue-600 hover:text-blue-800 text-sm font-semibold">Voir détails</button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  )
}