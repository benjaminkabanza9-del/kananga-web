import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function NouveauDossier() {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [nomCommune, setNomCommune] = useState('Chargement...')
  
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)
  const [copied, setCopied] = useState(false)
  
  const [formData, setFormData] = useState({
    enfant_nom: '', enfant_prenom: '', enfant_sexe: 'M', enfant_date_naissance: '', enfant_lieu_naissance: '',
    pere_nom: '', pere_profession: '', pere_nationalite: 'Congolaise', 
    pere_lieu_naissance: '', pere_date_naissance: '', pere_residence: '',
    mere_nom: '', mere_profession: '', mere_nationalite: 'Congolaise',
    mere_lieu_naissance: '', mere_date_naissance: '', mere_residence: '',
    declarant_nom: '', declarant_qualite: 'Père', 
    declarant_lieu_naissance: '', declarant_date_naissance: '', 
    declarant_profession: '', declarant_residence: '',
    lecture_langue: 'Français', lecture_interprete: ''
  })
  
  const [file, setFile] = useState(null)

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
        const { data } = await supabase.from('communes').select('nom').eq('id', parsedUser.commune_id).single()
        if (data) setNomCommune(data.nom)
        else setNomCommune('Inconnue')
      } else {
        setNomCommune('Non assignée')
      }
    }
    fetchCommune()
  }, [navigate])

  const handleChange = (e) => {
    const { name, value } = e.target
    let newFormData = { ...formData, [name]: value }

    if (name.startsWith('declarant_')) {
      if (formData.declarant_qualite === 'Père') {
        if (name === 'declarant_nom') newFormData.pere_nom = value
        if (name === 'declarant_lieu_naissance') newFormData.pere_lieu_naissance = value
        if (name === 'declarant_date_naissance') newFormData.pere_date_naissance = value
        if (name === 'declarant_profession') newFormData.pere_profession = value
        if (name === 'declarant_residence') newFormData.pere_residence = value
      } 
      else if (formData.declarant_qualite === 'Mère') {
        if (name === 'declarant_nom') newFormData.mere_nom = value
        if (name === 'declarant_lieu_naissance') newFormData.mere_lieu_naissance = value
        if (name === 'declarant_date_naissance') newFormData.mere_date_naissance = value
        if (name === 'declarant_profession') newFormData.mere_profession = value
        if (name === 'declarant_residence') newFormData.mere_residence = value
      }
    }

    if (name === 'declarant_qualite') {
      if (value === 'Père') {
        newFormData = {
          ...newFormData,
          pere_nom: newFormData.declarant_nom, pere_lieu_naissance: newFormData.declarant_lieu_naissance,
          pere_date_naissance: newFormData.declarant_date_naissance, pere_profession: newFormData.declarant_profession,
          pere_residence: newFormData.declarant_residence,
          mere_nom: '', mere_lieu_naissance: '', mere_date_naissance: '', mere_profession: '', mere_residence: ''
        }
      } else if (value === 'Mère') {
        newFormData = {
          ...newFormData,
          mere_nom: newFormData.declarant_nom, mere_lieu_naissance: newFormData.declarant_lieu_naissance,
          mere_date_naissance: newFormData.declarant_date_naissance, mere_profession: newFormData.declarant_profession,
          mere_residence: newFormData.declarant_residence,
          pere_nom: '', pere_lieu_naissance: '', pere_date_naissance: '', pere_profession: '', pere_residence: ''
        }
      } else {
        newFormData = {
          ...newFormData,
          pere_nom: '', pere_lieu_naissance: '', pere_date_naissance: '', pere_profession: '', pere_residence: '',
          mere_nom: '', mere_lieu_naissance: '', mere_date_naissance: '', mere_profession: '', mere_residence: ''
        }
      }
    }
    setFormData(newFormData)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(null)

    try {
      if (!user || !user.commune_id) throw new Error("Erreur : Votre compte Agent n'est pas lié à une commune.")

      let documentUrl = null
      if (file) {
        const fileExt = file.name.split('.').pop()
        const fileName = `${Date.now()}.${fileExt}`
        const { error: uploadError } = await supabase.storage.from('documents').upload(fileName, file)
        if (uploadError) throw new Error("Erreur d'upload : " + uploadError.message)
        const { data: urlData } = supabase.storage.from('documents').getPublicUrl(fileName)
        documentUrl = urlData.publicUrl
      }

      const randomNum = Math.floor(1000 + Math.random() * 9000)
      const prefix = nomCommune !== 'Non assignée' ? nomCommune.substring(0, 3).toUpperCase() : 'KAN'
      const numeroSuivi = `${prefix}-${randomNum}`

      const { error: insertError } = await supabase.from('actes').insert([{
        numero_suivi: numeroSuivi,
        commune_id: user.commune_id,
        agent_id: user.id,
        document_url: documentUrl,
        statut: 'en_attente',
        ...formData
      }])

      if (insertError) throw new Error(insertError.message)
      setSuccess({ numero: numeroSuivi })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(success.numero)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    localStorage.removeItem('kananga_user')
    navigate('/login')
  }

  const resetForm = () => {
    setSuccess(null); 
    setFormData({ 
      enfant_nom: '', enfant_prenom: '', enfant_sexe: 'M', enfant_date_naissance: '', enfant_lieu_naissance: '', 
      pere_nom: '', pere_profession: '', pere_nationalite: 'Congolaise', pere_lieu_naissance: '', pere_date_naissance: '', pere_residence: '',
      mere_nom: '', mere_profession: '', mere_nationalite: 'Congolaise', mere_lieu_naissance: '', mere_date_naissance: '', mere_residence: '',
      declarant_nom: '', declarant_qualite: 'Père', declarant_lieu_naissance: '', declarant_date_naissance: '', declarant_profession: '', declarant_residence: '',
      lecture_langue: 'Français', lecture_interprete: ''
    }); 
    setFile(null); 
  }

  const isPereDisabled = formData.declarant_qualite === 'Père'
  const isMereDisabled = formData.declarant_qualite === 'Mère'

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      <header className="bg-blue-900 text-white p-4 shadow-md flex justify-between items-center sticky top-0 z-10">
        <div>
          <h1 className="text-xl font-bold">Nouveau Dossier de Naissance</h1>
          <p className="text-blue-200 text-sm">Saisie Bureau - Commune : {nomCommune}</p>
        </div>
        <div className="flex items-center space-x-4">
          <span className="text-sm font-semibold">{user?.nom_complet}</span>
          <button onClick={handleLogout} className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg font-semibold transition">Déconnexion</button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full p-6">
        {success ? (
          <div className="flex items-center justify-center h-full pt-10">
            <div className="bg-white p-8 rounded-xl shadow-lg max-w-md w-full text-center">
              <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">✅</div>
              <h2 className="text-2xl font-bold text-gray-800 mb-2">Dossier enregistré !</h2>
              <p className="text-gray-600 mb-6">Le numéro de suivi à donner au parent est :</p>
              <div className="flex items-center gap-2 mb-6">
                <div className="bg-gray-100 border border-gray-300 rounded-lg p-4 font-mono text-3xl font-bold text-blue-900 tracking-widest flex-1">{success.numero}</div>
                <button onClick={handleCopy} className={`px-4 py-4 rounded-lg font-semibold transition flex flex-col items-center justify-center gap-1 border ${copied ? 'bg-green-50 border-green-200 text-green-700' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'}`}>
                  {copied ? <span className="text-xs font-bold">Copié</span> : <span className="text-xs font-bold">Copier</span>}
                </button>
              </div>
              <button onClick={resetForm} className="w-full bg-blue-600 hover:bg-blue-700 text-white py-3 rounded-lg font-bold transition mb-3">Saisir un nouveau dossier</button>
              <button onClick={() => navigate('/agent')} className="w-full bg-gray-100 hover:bg-gray-200 text-gray-700 py-3 rounded-lg font-bold transition">Retour à l'espace Agent</button>
            </div>
          </div>
        ) : (
          <>
            <button onClick={() => navigate(-1)} className="text-blue-600 font-semibold mb-6 flex items-center gap-1 hover:underline">&larr; Retour en arrière</button>

            {error && <div className="bg-red-100 text-red-700 p-4 rounded-lg mb-6 shadow-sm">{error}</div>}

            <form onSubmit={handleSubmit} className="bg-white rounded-xl shadow-lg overflow-hidden" autoComplete="off">
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
                <div className="flex flex-col border-b lg:border-b-0 lg:border-r border-gray-200">
                  <div className="p-6 border-b border-gray-200">
                    <h2 className="text-lg font-bold text-blue-800 mb-4 flex items-center gap-2"><span className="bg-blue-100 text-blue-700 w-8 h-8 rounded-full flex items-center justify-center">1</span> Informations de l'Enfant</h2>
                    <div className="grid grid-cols-2 gap-4">
                      <div><label className="block text-sm font-medium text-gray-700 mb-1">Nom complet *</label><input type="text" name="enfant_nom" autoComplete="off" value={formData.enfant_nom} required onChange={handleChange} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Ex: KABILA MUKENDI" /></div>
                      <div><label className="block text-sm font-medium text-gray-700 mb-1">Prénom *</label><input type="text" name="enfant_prenom" autoComplete="off" value={formData.enfant_prenom} required onChange={handleChange} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Ex: Joseph" /></div>
                      <div><label className="block text-sm font-medium text-gray-700 mb-1">Sexe *</label><select name="enfant_sexe" value={formData.enfant_sexe} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg bg-white focus:ring-2 focus:ring-blue-500 outline-none"><option value="M">Masculin</option><option value="F">Féminin</option></select></div>
                      <div><label className="block text-sm font-medium text-gray-700 mb-1">Date de naissance *</label><input type="date" name="enfant_date_naissance" value={formData.enfant_date_naissance} required onChange={handleChange} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" /></div>
                      <div className="col-span-2"><label className="block text-sm font-medium text-gray-700 mb-1">Lieu de naissance *</label><input type="text" name="enfant_lieu_naissance" autoComplete="off" value={formData.enfant_lieu_naissance} required onChange={handleChange} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Hôpital, Ville..." /></div>
                    </div>
                  </div>

                  <div className="p-6 bg-gray-50 flex-1">
                    <h2 className="text-lg font-bold text-blue-800 mb-4 flex items-center gap-2"><span className="bg-blue-100 text-blue-700 w-8 h-8 rounded-full flex items-center justify-center">3</span> Le Déclarant</h2>
                    <p className="text-xs text-gray-500 mb-4 italic">Les infos se copient automatiquement dans la colonne du parent correspondant.</p>
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      {/* 👇 MODIFICATION DÉCLARANT : KAYEMBE MUAMBA Henoc */}
                      <div className="col-span-2">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Nom complet *</label>
                        <input type="text" name="declarant_nom" autoComplete="off" value={formData.declarant_nom} required onChange={handleChange} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Ex: KAYEMBE MUAMBA Henoc" />
                      </div>
                      <div className="col-span-2"><label className="block text-sm font-medium text-gray-700 mb-1">Qualité</label><select name="declarant_qualite" value={formData.declarant_qualite} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg bg-white focus:ring-2 focus:ring-blue-500 outline-none"><option value="Père">Père</option><option value="Mère">Mère</option><option value="Tuteur">Tuteur</option><option value="Autre">Autre</option></select></div>
                      <div><label className="block text-sm font-medium text-gray-700 mb-1">Né(e) à</label><input type="text" name="declarant_lieu_naissance" autoComplete="off" value={formData.declarant_lieu_naissance} onChange={handleChange} className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="Lieu de naissance" /></div>
                      <div><label className="block text-sm font-medium text-gray-700 mb-1">Date de naissance</label><input type="date" name="declarant_date_naissance" value={formData.declarant_date_naissance} onChange={handleChange} className="w-full px-3 py-2 border rounded-lg text-sm" /></div>
                      <div><label className="block text-sm font-medium text-gray-700 mb-1">Profession</label><input type="text" name="declarant_profession" autoComplete="off" value={formData.declarant_profession} onChange={handleChange} className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="Ex: Enseignant" /></div>
                      <div><label className="block text-sm font-medium text-gray-700 mb-1">Résidant à</label><input type="text" name="declarant_residence" autoComplete="off" value={formData.declarant_residence} onChange={handleChange} className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="Adresse actuelle" /></div>
                    </div>
                    <div className="mt-4 pt-4 border-t border-gray-200"><label className="block text-sm font-medium text-gray-700 mb-1">Certificat de Naissance</label><input type="file" accept="image/*,.pdf" onChange={(e) => setFile(e.target.files[0])} className="w-full px-4 py-1.5 border rounded-lg bg-white text-sm" /></div>
                  </div>
                </div>

                <div className="flex flex-col">
                  <div className="p-6 border-b border-gray-200">
                    <h2 className="text-lg font-bold text-blue-800 mb-4 flex items-center gap-2"><span className="bg-blue-100 text-blue-700 w-8 h-8 rounded-full flex items-center justify-center">2</span> Informations des Parents</h2>
                    <div className="space-y-6">
                      <div>
                        <h3 className="font-semibold text-gray-700 mb-2 border-b pb-1">Père</h3>
                        <div className={`grid grid-cols-2 gap-3 ${isPereDisabled ? 'opacity-70' : ''}`}>
                          {/* 👇 MODIFICATION PÈRE : KABILA MUKENDI Joseph */}
                          <div className="col-span-2">
                             <label className="block text-xs font-medium text-gray-500 mb-1">Nom complet</label>
                             <input type="text" name="pere_nom" autoComplete="off" value={formData.pere_nom} placeholder="Ex: KABILA MUKENDI Joseph" onChange={handleChange} disabled={isPereDisabled} className={`w-full px-3 py-2 border rounded-lg text-sm ${isPereDisabled ? 'bg-gray-100 cursor-not-allowed' : ''}`} />
                          </div>
                          <input type="text" name="pere_lieu_naissance" autoComplete="off" value={formData.pere_lieu_naissance} placeholder="Lieu de naissance" onChange={handleChange} disabled={isPereDisabled} className={`w-full px-3 py-2 border rounded-lg text-sm ${isPereDisabled ? 'bg-gray-100 cursor-not-allowed' : ''}`} />
                          <input type="date" name="pere_date_naissance" value={formData.pere_date_naissance} onChange={handleChange} disabled={isPereDisabled} className={`w-full px-3 py-2 border rounded-lg text-sm ${isPereDisabled ? 'bg-gray-100 cursor-not-allowed' : ''}`} title="Date de naissance du père" />
                          <input type="text" name="pere_profession" autoComplete="off" value={formData.pere_profession} placeholder="Profession" onChange={handleChange} disabled={isPereDisabled} className={`w-full px-3 py-2 border rounded-lg text-sm ${isPereDisabled ? 'bg-gray-100 cursor-not-allowed' : ''}`} />
                          <input type="text" name="pere_nationalite" autoComplete="off" value={formData.pere_nationalite} placeholder="Nationalité" onChange={handleChange} disabled={isPereDisabled} className={`w-full px-3 py-2 border rounded-lg text-sm ${isPereDisabled ? 'bg-gray-100 cursor-not-allowed' : ''}`} />
                          <input type="text" name="pere_residence" autoComplete="off" value={formData.pere_residence} placeholder="Résidence actuelle" onChange={handleChange} disabled={isPereDisabled} className={`w-full px-3 py-2 border rounded-lg text-sm col-span-2 ${isPereDisabled ? 'bg-gray-100 cursor-not-allowed' : ''}`} />
                        </div>
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-700 mb-2 border-b pb-1">Mère</h3>
                        <div className={`grid grid-cols-2 gap-3 ${isMereDisabled ? 'opacity-70' : ''}`}>
                          {/* 👇 MODIFICATION MÈRE : KANKU NTUMBA Marie */}
                          <div className="col-span-2">
                             <label className="block text-xs font-medium text-gray-500 mb-1">Nom complet</label>
                             <input type="text" name="mere_nom" autoComplete="off" value={formData.mere_nom} placeholder="Ex: KANKU NTUMBA Marie" onChange={handleChange} disabled={isMereDisabled} className={`w-full px-3 py-2 border rounded-lg text-sm ${isMereDisabled ? 'bg-gray-100 cursor-not-allowed' : ''}`} />
                          </div>
                          <input type="text" name="mere_lieu_naissance" autoComplete="off" value={formData.mere_lieu_naissance} placeholder="Lieu de naissance" onChange={handleChange} disabled={isMereDisabled} className={`w-full px-3 py-2 border rounded-lg text-sm ${isMereDisabled ? 'bg-gray-100 cursor-not-allowed' : ''}`} />
                          <input type="date" name="mere_date_naissance" value={formData.mere_date_naissance} onChange={handleChange} disabled={isMereDisabled} className={`w-full px-3 py-2 border rounded-lg text-sm ${isMereDisabled ? 'bg-gray-100 cursor-not-allowed' : ''}`} title="Date de naissance de la mère" />
                          <input type="text" name="mere_profession" autoComplete="off" value={formData.mere_profession} placeholder="Profession" onChange={handleChange} disabled={isMereDisabled} className={`w-full px-3 py-2 border rounded-lg text-sm ${isMereDisabled ? 'bg-gray-100 cursor-not-allowed' : ''}`} />
                          <input type="text" name="mere_nationalite" autoComplete="off" value={formData.mere_nationalite} placeholder="Nationalité" onChange={handleChange} disabled={isMereDisabled} className={`w-full px-3 py-2 border rounded-lg text-sm ${isMereDisabled ? 'bg-gray-100 cursor-not-allowed' : ''}`} />
                          <input type="text" name="mere_residence" autoComplete="off" value={formData.mere_residence} placeholder="Résidence actuelle" onChange={handleChange} disabled={isMereDisabled} className={`w-full px-3 py-2 border rounded-lg text-sm col-span-2 ${isMereDisabled ? 'bg-gray-100 cursor-not-allowed' : ''}`} />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-6 bg-blue-50/30 flex-1">
                    <h2 className="text-lg font-bold text-blue-800 mb-4 flex items-center gap-2"><span className="bg-blue-100 text-blue-700 w-8 h-8 rounded-full flex items-center justify-center">4</span> Lecture de l'Acte</h2>
                    <div className="grid grid-cols-1 gap-4">
                      <div><label className="block text-sm font-medium text-gray-700 mb-1">Langue de lecture</label><input type="text" name="lecture_langue" autoComplete="off" value={formData.lecture_langue} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Ex: Français, Tshiluba..." /></div>
                      <div><label className="block text-sm font-medium text-gray-700 mb-1">Nom de l'interprète (si nécessaire)</label><input type="text" name="lecture_interprete" autoComplete="off" value={formData.lecture_interprete} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Ex: Jean Dupont" /></div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6 bg-gray-100 border-t border-gray-200 flex justify-end">
                <button type="submit" disabled={loading} className="bg-blue-600 hover:bg-blue-700 text-white py-3 px-10 rounded-lg font-bold transition disabled:opacity-50 text-lg shadow-md">
                  {loading ? 'Enregistrement...' : 'Enregistrer le dossier'}
                </button>
              </div>
            </form>
          </>
        )}
      </main>
    </div>
  )
}