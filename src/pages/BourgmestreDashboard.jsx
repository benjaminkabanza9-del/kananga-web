import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function BourgmestreDashboard() {
  const [user, setUser] = useState(null)
  const [nomCommune, setNomCommune] = useState('Chargement...')
  
  // Navigation
  const [vueActive, setVueActive] = useState('menu') 

  // Données
  const [tousLesActes, setTousLesActes] = useState([]) 
  const [loading, setLoading] = useState(true)

  // Modales & Actions
  const [selectedActe, setSelectedActe] = useState(null)
  const [motifRejet, setMotifRejet] = useState('')
  const [actionLoading, setActionLoading] = useState(false)
  const [errorModal, setErrorModal] = useState(null)
  
  // 🛠️ État pour le Toast de confirmation
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' })

  // Configuration
  const [showConfig, setShowConfig] = useState(false)
  const [configData, setConfigData] = useState({ district: '', chefferie: '', bureau_principal: '', bureau_secondaire: '' })
  const [savingConfig, setSavingConfig] = useState(false)
  const [configSuccess, setConfigSuccess] = useState(false)
  const [configError, setConfigError] = useState(null)

  const navigate = useNavigate()

  const fetchData = async (communeId) => {
    setLoading(true)
    const { data, error } = await supabase
      .from('actes')
      .select(`*, profiles:agent_id ( nom_complet )`)
      .eq('commune_id', communeId)
      .order('created_at', { ascending: false })

    if (!error && data) {
      setTousLesActes(data)
    }
    setLoading(false)
  }

  useEffect(() => {
    const storedUser = localStorage.getItem('kananga_user')
    if (!storedUser) {
      navigate('/login')
      return
    }
    const parsedUser = JSON.parse(storedUser)
    setUser(parsedUser)

    if (parsedUser.commune_id) {
      supabase.from('communes').select('*').eq('id', parsedUser.commune_id).single().then(({ data: communeData }) => {
        if (communeData) {
          setNomCommune(communeData.nom)
          setConfigData({
            district: communeData.district || 'Kananga',
            chefferie: communeData.chefferie || 'Kananga',
            bureau_principal: communeData.bureau_principal || '',
            bureau_secondaire: communeData.bureau_secondaire || ''
          })
        }
      })
      fetchData(parsedUser.commune_id)
    } else {
      setNomCommune('Non assignée')
      setLoading(false)
    }
  }, [navigate])

  // Fonction pour afficher le Toast
  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type })
    setTimeout(() => {
      setToast({ show: false, message: '', type: 'success' })
    }, 3000) // Le message reste 3 secondes
  }

  // 👇 FONCTION DE DÉCONNEXION MISE À JOUR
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

  const handleSaveConfig = async (e) => {
    e.preventDefault()
    setSavingConfig(true)
    setConfigSuccess(false)
    setConfigError(null)

    const { error } = await supabase
      .from('communes')
      .update({
        district: configData.district,
        chefferie: configData.chefferie,
        bureau_principal: configData.bureau_principal,
        bureau_secondaire: configData.bureau_secondaire
      })
      .eq('id', user.commune_id)

    if (error) {
      setConfigError("Erreur : " + error.message)
    } else {
      setConfigSuccess(true)
      setTimeout(() => {
        setConfigSuccess(false)
        setShowConfig(false)
      }, 2000)
    }
    setSavingConfig(false)
  }

  const handleValider = async () => {
    setActionLoading(true)
    setErrorModal(null)
    const { error } = await supabase
      .from('actes')
      .update({ statut: 'valide', bourgmestre_id: user.id, date_validation: new Date().toISOString() })
      .eq('id', selectedActe.id)

    if (error) {
      setErrorModal("Erreur : " + error.message)
      setActionLoading(false)
    } else {
      setSelectedActe(null) // 1. On ferme la modale
      fetchData(user.commune_id) // 2. On rafraîchit la liste
      showToast("Dossier validé avec succès !", 'success') // 3. On affiche le message de succès
      setActionLoading(false)
    }
  }

  const handleRejeter = async () => {
    if (!motifRejet) {
      setErrorModal("Veuillez indiquer un motif de rejet.")
      return
    }
    setActionLoading(true)
    setErrorModal(null)
    const { error } = await supabase
      .from('actes')
      .update({ statut: 'rejete', motif_rejet: motifRejet, bourgmestre_id: user.id })
      .eq('id', selectedActe.id)

    if (error) {
      setErrorModal("Erreur : " + error.message)
      setActionLoading(false)
    } else {
      setSelectedActe(null) // 1. On ferme la modale
      setMotifRejet('') // On vide le champ
      fetchData(user.commune_id) // 2. On rafraîchit la liste
      showToast("Dossier rejeté avec succès !", 'error') // 3. On affiche le message de succès
      setActionLoading(false)
    }
  }

  const retourVersMenu = () => {
    setVueActive('menu')
  }

  // Filtrage des données pour les vues
  const actesEnAttente = tousLesActes.filter(a => a.statut === 'en_attente')
  const actesValides = tousLesActes.filter(a => a.statut === 'valide' || a.statut === 'imprime')

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col relative">
      
      {/* 🛠️ TOAST DE CONFIRMATION (S'affiche par dessus tout, même sans modale) */}
      {toast.show && (
        <div className="fixed top-6 left-1/2 transform -translate-x-1/2 z-[100] animate-fade-in shadow-2xl rounded-xl bg-white border border-gray-100 p-4 flex items-center gap-3">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${toast.type === 'success' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
            {toast.type === 'success' ? (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>
            ) : (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M6 18L18 6M6 6l12 12"></path></svg>
            )}
          </div>
          <p className="text-lg font-bold text-gray-800 pr-4">{toast.message}</p>
        </div>
      )}

      {/* HEADER */}
      <header className="bg-blue-900 text-white p-4 shadow-md flex justify-between items-center sticky top-0 z-20 print:hidden">
        <div>
          <h1 className="text-xl font-bold">Espace Bourgmestre</h1>
          <p className="text-blue-200 text-sm">Commune : {nomCommune}</p>
        </div>
        <div className="flex items-center space-x-4">
          <span className="text-sm font-semibold">{user?.nom_complet}</span>
          <button onClick={handleLogout} className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg font-semibold transition">
            Déconnexion
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full p-6 print:hidden">
        
        {/* MENU PRINCIPAL (4 CARTES) */}
        {vueActive === 'menu' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8 animate-fade-in">
            
            <div onClick={() => setVueActive('en_attente')} className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md hover:border-blue-300 cursor-pointer transition flex flex-col items-center text-center group h-full">
              <div className="w-20 h-20 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"></path></svg>
              </div>
              <h2 className="text-xl font-bold text-gray-800 mb-2">Dossiers à examiner</h2>
              <p className="text-gray-500 text-sm">Voir les {actesEnAttente.length} dossiers en attente de validation</p>
            </div>

            <div onClick={() => setVueActive('valide')} className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md hover:border-green-300 cursor-pointer transition flex flex-col items-center text-center group h-full">
              <div className="w-20 h-20 bg-green-50 text-green-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              </div>
              <h2 className="text-xl font-bold text-gray-800 mb-2">Dossiers Validés</h2>
              <p className="text-gray-500 text-sm">Consulter les {actesValides.length} dossiers validés</p>
            </div>

            <div onClick={() => setVueActive('stats')} className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md hover:border-purple-300 cursor-pointer transition flex flex-col items-center text-center group h-full">
              <div className="w-20 h-20 bg-purple-50 text-purple-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path></svg>
              </div>
              <h2 className="text-xl font-bold text-gray-800 mb-2">Statistiques</h2>
              <p className="text-gray-500 text-sm">Vue d'ensemble de l'activité de la commune</p>
            </div>

            {/* CARTE : CONFIGURATION */}
            <div onClick={() => setShowConfig(true)} className="bg-white p-8 rounded-2xl shadow-sm border border-gray-200 hover:shadow-md hover:border-gray-400 cursor-pointer transition flex flex-col items-center text-center group h-full">
              <div className="w-20 h-20 bg-gray-100 text-gray-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
              </div>
              <h2 className="text-xl font-bold text-gray-800 mb-2">Configurer ma commune</h2>
              <p className="text-gray-500 text-sm">Gérer les informations administratives (District, Bureau...)</p>
            </div>

          </div>
        )}

        {/* VUE : DOSSIERS EN ATTENTE */}
        {vueActive === 'en_attente' && (
          <div className="mt-4 animate-fade-in space-y-6">
            <button onClick={retourVersMenu} className="text-blue-600 font-semibold mb-2 flex items-center gap-1 hover:underline">&larr; Retour en arrière</button>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-4 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
                <h3 className="font-bold text-gray-800 text-lg">📥 Dossiers à examiner</h3>
              </div>
              {loading ? (
                <div className="p-8 text-center text-gray-500">Chargement...</div>
              ) : actesEnAttente.length === 0 ? (
                <div className="p-12 text-center text-gray-500 flex flex-col items-center">
                  <span className="text-4xl mb-4">✅</span>
                  <p className="text-lg font-medium">Aucun dossier en attente.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-100 text-gray-600 text-sm border-b">
                        <th className="p-4 font-semibold">Date</th>
                        <th className="p-4 font-semibold">N° Suivi</th>
                        <th className="p-4 font-semibold">Enfant</th>
                        <th className="p-4 font-semibold">Agent</th>
                        <th className="p-4 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {actesEnAttente.map((acte) => (
                        <tr key={acte.id} className="border-b hover:bg-gray-50 transition">
                          <td className="p-4 text-sm text-gray-600">{new Date(acte.created_at).toLocaleDateString('fr-FR')}</td>
                          <td className="p-4 font-mono font-bold text-blue-800">{acte.numero_suivi}</td>
                          <td className="p-4 font-medium text-gray-800">{acte.enfant_nom.toUpperCase()} {acte.enfant_prenom}</td>
                          <td className="p-4 text-sm text-gray-600">{acte.profiles?.nom_complet || 'Inconnu'}</td>
                          <td className="p-4 text-right">
                            <button 
                              onClick={() => { setSelectedActe(acte); setMotifRejet(''); setErrorModal(null); }}
                              className="bg-blue-100 text-blue-700 hover:bg-blue-200 px-4 py-2 rounded-lg font-semibold text-sm transition"
                            >
                              Examiner
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* VUE : DOSSIERS VALIDÉS */}
        {vueActive === 'valide' && (
          <div className="mt-4 animate-fade-in space-y-6">
            <button onClick={retourVersMenu} className="text-blue-600 font-semibold mb-2 flex items-center gap-1 hover:underline">&larr; Retour en arrière</button>
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="p-4 border-b border-gray-200 bg-gray-50">
                <h3 className="font-bold text-gray-800 text-lg">✅ Dossiers Validés</h3>
              </div>
              {actesValides.length === 0 ? (
                <div className="p-12 text-center text-gray-500">Aucun dossier validé pour le moment.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-100 text-gray-600 text-sm border-b">
                        <th className="p-4 font-semibold">Date validation</th>
                        <th className="p-4 font-semibold">N° Suivi</th>
                        <th className="p-4 font-semibold">Enfant</th>
                        <th className="p-4 font-semibold">Statut</th>
                        <th className="p-4 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {actesValides.map((acte) => (
                        <tr key={acte.id} className="border-b hover:bg-gray-50 transition">
                          <td className="p-4 text-sm text-gray-600">{acte.date_validation ? new Date(acte.date_validation).toLocaleDateString('fr-FR') : '-'}</td>
                          <td className="p-4 font-mono font-bold text-blue-800">{acte.numero_suivi}</td>
                          <td className="p-4 font-medium text-gray-800">{acte.enfant_nom.toUpperCase()} {acte.enfant_prenom}</td>
                          <td className="p-4">
                            <span className="px-3 py-1 rounded-full text-xs font-bold uppercase bg-green-100 text-green-700">
                              {acte.statut === 'imprime' ? 'Imprimé' : 'Validé'}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <button onClick={() => { setSelectedActe(acte); setErrorModal(null); }} className="text-blue-600 hover:text-blue-800 text-sm font-semibold">
                              Voir détails
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* VUE : STATISTIQUES */}
        {vueActive === 'stats' && (
          <div className="mt-4 animate-fade-in space-y-6">
            <button onClick={retourVersMenu} className="text-blue-600 font-semibold mb-2 flex items-center gap-1 hover:underline">&larr; Retour en arrière</button>
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
              <h2 className="text-xl font-bold text-gray-800 mb-6">Statistiques de la Commune</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-xl border border-gray-200 border-t-4 border-t-yellow-400">
                  <p className="text-gray-500 text-sm font-semibold mb-1">⏳ En attente</p>
                  <p className="text-4xl font-bold text-yellow-600">{actesEnAttente.length}</p>
                </div>
                <div className="bg-white p-6 rounded-xl border border-gray-200 border-t-4 border-t-green-400">
                  <p className="text-gray-500 text-sm font-semibold mb-1">✅ Validés</p>
                  <p className="text-4xl font-bold text-green-600">{actesValides.length}</p>
                </div>
                <div className="bg-white p-6 rounded-xl border border-gray-200 border-t-4 border-t-red-400">
                  <p className="text-gray-500 text-sm font-semibold mb-1">❌ Rejetés</p>
                  <p className="text-4xl font-bold text-red-600">{tousLesActes.filter(a => a.statut === 'rejete').length}</p>
                </div>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* MODALE D'EXAMEN (EN ATTENTE OU DÉTAILS) */}
      {selectedActe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={() => setSelectedActe(null)}></div>
          
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col relative z-10 border border-gray-100 overflow-hidden">
            <div className="p-4 border-b border-gray-200 flex justify-between items-center bg-gray-50">
              <div>
                <h3 className="text-xl font-bold text-gray-800">
                  {selectedActe.statut === 'en_attente' ? 'Examen du dossier' : 'Détails du dossier'} {selectedActe.numero_suivi}
                </h3>
                <p className="text-sm text-gray-500">Saisi par {selectedActe.profiles?.nom_complet} le {new Date(selectedActe.created_at).toLocaleDateString('fr-FR')}</p>
              </div>
              <button onClick={() => setSelectedActe(null)} className="text-gray-400 hover:text-gray-600 text-2xl font-bold">&times;</button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 relative">
              {errorModal && <div className="p-3 bg-red-100 text-red-700 rounded-lg text-sm">{errorModal}</div>}
              
              {selectedActe.statut === 'rejete' && (
                <div className="p-3 bg-red-50 text-red-800 rounded-lg text-sm border border-red-100">
                  <strong>Motif du rejet :</strong> {selectedActe.motif_rejet}
                </div>
              )}

              <div>
                <h4 className="font-bold text-blue-800 border-b pb-1 mb-3">1. Informations de l'Enfant</h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <p><span className="text-gray-500">Nom :</span> <span className="font-semibold">{selectedActe.enfant_nom.toUpperCase()}</span></p>
                  <p><span className="text-gray-500">Prénom :</span> <span className="font-semibold">{selectedActe.enfant_prenom}</span></p>
                  <p><span className="text-gray-500">Sexe :</span> <span className="font-semibold">{selectedActe.enfant_sexe === 'M' ? 'Masculin' : 'Féminin'}</span></p>
                  <p><span className="text-gray-500">Né(e) le :</span> <span className="font-semibold">{new Date(selectedActe.enfant_date_naissance).toLocaleDateString('fr-FR')}</span></p>
                  <p className="col-span-2"><span className="text-gray-500">Lieu :</span> <span className="font-semibold">{selectedActe.enfant_lieu_naissance}</span></p>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-blue-800 border-b pb-1 mb-3">2. Parents</h4>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="font-semibold mb-1">Père</p>
                    <p><span className="text-gray-500">Nom :</span> {selectedActe.pere_nom || '-'}</p>
                    <p><span className="text-gray-500">Profession :</span> {selectedActe.pere_profession || '-'}</p>
                    <p><span className="text-gray-500">Nationalité :</span> {selectedActe.pere_nationalite || '-'}</p>
                  </div>
                  <div>
                    <p className="font-semibold mb-1">Mère</p>
                    <p><span className="text-gray-500">Nom :</span> {selectedActe.mere_nom || '-'}</p>
                    <p><span className="text-gray-500">Profession :</span> {selectedActe.mere_profession || '-'}</p>
                    <p><span className="text-gray-500">Nationalité :</span> {selectedActe.mere_nationalite || '-'}</p>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-blue-800 border-b pb-1 mb-3">3. Déclarant & Document</h4>
                <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                  <p><span className="text-gray-500">Nom :</span> <span className="font-semibold">{selectedActe.declarant_nom}</span></p>
                  <p><span className="text-gray-500">Qualité :</span> <span className="font-semibold">{selectedActe.declarant_qualite}</span></p>
                </div>
                
                {selectedActe.document_url ? (
                  <div className="border border-gray-200 rounded-lg p-2 bg-gray-50">
                    <p className="text-xs text-gray-500 mb-2">Document scanné :</p>
                    <a href={selectedActe.document_url} target="_blank" rel="noopener noreferrer" className="block w-48 h-48 border border-gray-300 rounded overflow-hidden hover:opacity-80 transition">
                      <img src={selectedActe.document_url} alt="Document" className="w-full h-full object-cover" />
                    </a>
                  </div>
                ) : (
                  <p className="text-sm text-gray-500 italic">Aucun document joint.</p>
                )}
              </div>
            </div>

            {/* Actions uniquement si en attente */}
            {selectedActe.statut === 'en_attente' && (
              <div className="p-4 border-t border-gray-200 bg-gray-50">
                <div className="flex gap-4">
                  <div className="flex-1">
                    <input 
                      type="text" 
                      placeholder="Motif du rejet (obligatoire)"
                      value={motifRejet}
                      onChange={(e) => setMotifRejet(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none text-sm"
                      disabled={actionLoading}
                    />
                  </div>
                  <button onClick={handleRejeter} disabled={actionLoading} className="px-6 py-2 bg-red-100 text-red-700 hover:bg-red-200 rounded-lg font-semibold transition disabled:opacity-50">
                    Rejeter
                  </button>
                  <button onClick={handleValider} disabled={actionLoading} className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-bold transition disabled:opacity-50 shadow-sm flex items-center gap-2">
                    {actionLoading ? '...' : '✅ Valider'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODALE DE CONFIGURATION */}
      {showConfig && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-blue-900 text-white p-4 flex justify-between items-center">
              <h3 className="font-bold text-lg">Configuration de la Commune</h3>
              <button onClick={() => setShowConfig(false)} className="text-blue-200 hover:text-white text-2xl leading-none">&times;</button>
            </div>
            
            <form onSubmit={handleSaveConfig} className="p-6">
              <p className="text-sm text-gray-500 mb-4">Ces informations apparaîtront sur l'en-tête de tous les actes de la commune {nomCommune}.</p>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">District</label>
                  <input type="text" value={configData.district} onChange={(e) => setConfigData({...configData, district: e.target.value})} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Chefferie / Cité</label>
                  <input type="text" value={configData.chefferie} onChange={(e) => setConfigData({...configData, chefferie: e.target.value})} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Bureau Principal</label>
                  <input type="text" value={configData.bureau_principal} onChange={(e) => setConfigData({...configData, bureau_principal: e.target.value})} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Ex: KANANGA" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Bureau Secondaire</label>
                  <input type="text" value={configData.bureau_secondaire} onChange={(e) => setConfigData({...configData, bureau_secondaire: e.target.value })} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Ex: SNCC" />
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-3">
                <button type="button" onClick={() => setShowConfig(false)} className="px-4 py-2 text-gray-600 font-semibold hover:bg-gray-100 rounded-lg transition">Annuler</button>
                <button type="submit" disabled={savingConfig} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-bold transition disabled:opacity-50">
                  {savingConfig ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
              {configError && <p className="text-red-500 text-sm font-semibold text-center mt-3">{configError}</p>}
              {configSuccess && <p className="text-green-600 text-sm font-semibold text-center mt-3">✅ Configuration enregistrée !</p>}
            </form>
          </div>
        </div>
      )}

    </div>
  )
}