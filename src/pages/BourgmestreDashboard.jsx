import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function BourgmestreDashboard() {
  const [user, setUser] = useState(null)
  const [nomCommune, setNomCommune] = useState('Chargement...')
  const [actes, setActes] = useState([])
  const [loading, setLoading] = useState(true)
  
  // État pour gérer la fenêtre modale (Examen du dossier)
  const [selectedActe, setSelectedActe] = useState(null)
  const [motifRejet, setMotifRejet] = useState('')
  const [actionLoading, setActionLoading] = useState(false)
  const [errorModal, setErrorModal] = useState(null)

  // États pour la configuration
  const [showConfig, setShowConfig] = useState(false)
  const [configData, setConfigData] = useState({ district: '', chefferie: '', bureau_principal: '', bureau_secondaire: '' })
  const [savingConfig, setSavingConfig] = useState(false)
  const [configSuccess, setConfigSuccess] = useState(false)
  const [configError, setConfigError] = useState(null)

  const navigate = useNavigate()

  useEffect(() => {
    const storedUser = localStorage.getItem('kananga_user')
    if (!storedUser) {
      navigate('/login')
      return
    }
    const parsedUser = JSON.parse(storedUser)
    setUser(parsedUser)

    async function fetchData() {
      if (parsedUser.commune_id) {
        // 1. Récupérer les infos de la commune
        const { data: communeData } = await supabase.from('communes').select('*').eq('id', parsedUser.commune_id).single()
        if (communeData) {
          setNomCommune(communeData.nom)
          setConfigData({
            district: communeData.district || 'Kananga',
            chefferie: communeData.chefferie || 'Kananga',
            bureau_principal: communeData.bureau_principal || '',
            bureau_secondaire: communeData.bureau_secondaire || ''
          })
        }

        // 2. Récupérer les actes EN ATTENTE de cette commune
        const { data: actesData, error } = await supabase
          .from('actes')
          .select(`
            *,
            profiles:agent_id ( nom_complet )
          `)
          .eq('commune_id', parsedUser.commune_id)
          .eq('statut', 'en_attente')
          .order('created_at', { ascending: true })

        if (!error && actesData) {
          setActes(actesData)
        }
      } else {
        setNomCommune('Non assignée')
      }
      setLoading(false)
    }
    fetchData()
  }, [navigate])

  const handleLogout = async () => {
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
      console.error(error)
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
      .update({ 
        statut: 'valide', 
        bourgmestre_id: user.id,
        date_validation: new Date().toISOString()
      })
      .eq('id', selectedActe.id)

    if (error) {
      setErrorModal("Erreur lors de la validation : " + error.message)
    } else {
      setActes(actes.filter(a => a.id !== selectedActe.id))
      setSelectedActe(null)
    }
    setActionLoading(false)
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
      .update({ 
        statut: 'rejete', 
        motif_rejet: motifRejet,
        bourgmestre_id: user.id
      })
      .eq('id', selectedActe.id)

    if (error) {
      setErrorModal("Erreur lors du rejet : " + error.message)
    } else {
      setActes(actes.filter(a => a.id !== selectedActe.id))
      setSelectedActe(null)
      setMotifRejet('')
    }
    setActionLoading(false)
  }

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      
      <header className="bg-blue-900 text-white p-4 shadow-md flex justify-between items-center sticky top-0 z-20">
        <div>
          <h1 className="text-xl font-bold">Espace Bourgmestre</h1>
          <p className="text-blue-200 text-sm">Commune : {nomCommune}</p>
        </div>
        <div className="flex items-center space-x-4">
          
          <button 
            onClick={() => setShowConfig(true)}
            className="bg-blue-700 hover:bg-blue-600 px-4 py-2 rounded-lg font-semibold transition border border-blue-500 flex items-center gap-2 text-sm"
          >
            ⚙️ Configurer ma Commune
          </button>

          <span className="text-sm font-semibold">{user?.nom_complet}</span>
          <button onClick={handleLogout} className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg font-semibold transition">
            Déconnexion
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto w-full p-6 space-y-6">
        
        <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
          <h2 className="text-2xl font-bold text-gray-800 mb-1">Bonjour, {user?.nom_complet}</h2>
          <p className="text-gray-500">Voici les demandes d'actes de naissance en attente de votre validation.</p>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          <div className="p-4 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
            <h3 className="font-bold text-gray-800">Demandes en attente ({actes.length})</h3>
          </div>
          
          {loading ? (
            <div className="p-8 text-center text-gray-500">Chargement des dossiers...</div>
          ) : actes.length === 0 ? (
            <div className="p-12 text-center text-gray-500 flex flex-col items-center">
              <span className="text-4xl mb-4">✅</span>
              <p className="text-lg font-medium">Aucune demande en attente.</p>
              <p className="text-sm">Tous les dossiers de votre commune ont été traités.</p>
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
                  {actes.map((acte) => (
                    <tr key={acte.id} className="border-b hover:bg-gray-50 transition">
                      <td className="p-4 text-sm text-gray-600">
                        {new Date(acte.created_at).toLocaleDateString('fr-FR')}
                      </td>
                      <td className="p-4 font-mono font-bold text-blue-800">{acte.numero_suivi}</td>
                      <td className="p-4 font-medium text-gray-800">
                        {acte.enfant_nom.toUpperCase()} {acte.enfant_prenom}
                      </td>
                      <td className="p-4 text-sm text-gray-600">
                        {acte.profiles?.nom_complet || 'Inconnu'}
                      </td>
                      <td className="p-4 text-right">
                        <button 
                          onClick={() => setSelectedActe(acte)}
                          className="bg-blue-100 text-blue-700 hover:bg-blue-200 px-4 py-2 rounded-lg font-semibold text-sm transition"
                        >
                          Examiner le dossier
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {selectedActe && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-white/30 backdrop-blur-sm transition-opacity"
            onClick={() => setSelectedActe(null)}
          ></div>
          
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col relative z-10 border border-gray-100 overflow-hidden">
            
            <div className="p-4 border-b border-gray-200 flex justify-between items-center bg-gray-50">
              <div>
                <h3 className="text-xl font-bold text-gray-800">Examen du dossier {selectedActe.numero_suivi}</h3>
                <p className="text-sm text-gray-500">Saisi par {selectedActe.profiles?.nom_complet} le {new Date(selectedActe.created_at).toLocaleDateString('fr-FR')}</p>
              </div>
              <button onClick={() => setSelectedActe(null)} className="text-gray-400 hover:text-gray-600 text-2xl font-bold">&times;</button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              
              {errorModal && <div className="p-3 bg-red-100 text-red-700 rounded-lg text-sm">{errorModal}</div>}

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

            <div className="p-4 border-t border-gray-200 bg-gray-50">
              <div className="flex gap-4">
                <div className="flex-1">
                  <input 
                    type="text" 
                    placeholder="Motif du rejet (obligatoire pour rejeter)"
                    value={motifRejet}
                    onChange={(e) => setMotifRejet(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 outline-none text-sm"
                  />
                </div>
                <button 
                  onClick={handleRejeter}
                  disabled={actionLoading}
                  className="px-6 py-2 bg-red-100 text-red-700 hover:bg-red-200 rounded-lg font-semibold transition disabled:opacity-50"
                >
                  Rejeter le dossier
                </button>
                <button 
                  onClick={handleValider}
                  disabled={actionLoading}
                  className="px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-bold transition disabled:opacity-50 shadow-sm flex items-center gap-2"
                >
                  {actionLoading ? '...' : '✅ Valider l\'acte'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
                  <input type="text" value={configData.bureau_secondaire} onChange={(e) => setConfigData({...configData, bureau_secondaire: e.target.value})} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Ex: SNCC" />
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