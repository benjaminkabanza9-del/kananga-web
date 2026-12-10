import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function Register() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [nom, setNom] = useState('')
  const [role, setRole] = useState('agent')
  const [communeId, setCommuneId] = useState('')
  const [communes, setCommunes] = useState([])
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState(null)
  const navigate = useNavigate()

  useEffect(() => {
    async function loadCommunes() {
      const { data, error } = await supabase.from('communes').select('*')
      if (!error) setCommunes(data || [])
    }
    loadCommunes()
  }, [])

  const handleRegister = async (e) => {
    e.preventDefault()
    setMessage(null)

    if (password.length < 6) {
      setMessage({ type: 'error', text: "Le mot de passe doit contenir au moins 6 caractères." })
      return
    }

    setLoading(true)

    // 👇 VÉRIFICATION : Y a-t-il déjà quelqu'un avec ce rôle dans cette commune ?
    if ((role === 'bourgmestre' || role === 'agent') && communeId) {
      const { data: existingUser } = await supabase
        .from('profiles')
        .select('id')
        .eq('commune_id', communeId)
        .eq('role', role)
        .single()

      if (existingUser) {
        setMessage({ 
          type: 'error', 
          text: `Cette commune possède déjà un ${role === 'bourgmestre' ? 'Bourgmestre' : 'Agent'}. Veuillez contacter la Mairie pour gérer les affectations.` 
        })
        setLoading(false)
        return
      }
    }

    const communeToSend = (role === 'bourgmestre' || role === 'agent') && communeId
      ? communeId
      : null

    const { data, error } = await supabase.rpc('register_user', {
      p_email: email,
      p_password: password,
      p_nom_complet: nom,
      p_role: role,
      p_commune_id: communeToSend,
    })

    if (error) {
      setMessage({ type: 'error', text: "Erreur : " + error.message })
      setLoading(false)
      return
    }

    if (!data.success) {
      setMessage({ type: 'error', text: data.message })
      setLoading(false)
      return
    }

    setMessage({ type: 'success', text: data.message })
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col items-center justify-center p-4">
      <div className="bg-white p-8 rounded-xl shadow-lg max-w-md w-full">
        <div className="text-center mb-6">
          <h2 className="text-2xl font-bold text-gray-800">Créer un compte</h2>
          <p className="text-gray-500 text-sm mt-1">Demande d'accès à la plateforme</p>
        </div>

        {message && (
          <div className={`p-3 rounded-lg mb-4 text-sm ${message.type === 'error' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
            {message.text}
          </div>
        )}

        {message?.type !== 'success' && (
          <form onSubmit={handleRegister} className="space-y-4" autoComplete="off">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nom Complet</label>
              <input type="text" value={nom} onChange={(e) => setNom(e.target.value)} required autoComplete="name" placeholder="Ex: Jean Dupont" className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="Ex: jean@kananga.cd" className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mot de passe</label>
              <div className="relative">
                <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} autoComplete="new-password" placeholder="••••••••" className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none pr-10" />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500 hover:text-gray-700">
                  {showPassword ? (
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" /></svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5"><path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                  )}
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-1">Minimum 6 caractères.</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Je suis</label>
              <select value={role} onChange={(e) => { setRole(e.target.value); setCommuneId('') }} className="w-full px-4 py-2 border rounded-lg bg-white focus:ring-2 focus:ring-blue-500 outline-none">
                <option value="agent">Agent de l'État Civil</option>
                <option value="bourgmestre">Bourgmestre</option>
                <option value="mairie">Mairie Centrale</option>
              </select>
            </div>
            
            {(role === 'bourgmestre' || role === 'agent') && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Commune</label>
                <select value={communeId} onChange={(e) => setCommuneId(e.target.value)} required className="w-full px-4 py-2 border rounded-lg bg-white focus:ring-2 focus:ring-blue-500 outline-none">
                  <option value="">Sélectionner une commune...</option>
                  {communes.map((c) => (
                    <option key={c.id} value={c.id}>{c.nom}</option>
                  ))}
                </select>
              </div>
            )}

            <button type="submit" disabled={loading} className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition disabled:bg-blue-400 mt-2">
              {loading ? 'Envoi...' : "S'inscrire"}
            </button>
          </form>
        )}

        <div className="mt-6 text-center space-y-2">
          <Link to="/login" className="block text-sm text-blue-600 hover:underline">Déjà un compte ? Se connecter</Link>
          <Link to="/" className="block text-sm text-gray-500 hover:underline">&larr; Retour à l'accueil</Link>
        </div>
      </div>
    </div>
  )
}