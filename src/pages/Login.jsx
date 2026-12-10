import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const navigate = useNavigate()

  const handleLogin = async (e) => {
    e.preventDefault()
    setError(null)

    if (password.length < 6) {
      setError("Le mot de passe doit contenir au moins 6 caractères.")
      return
    }

    setLoading(true)
    const SUPER_ADMIN_EMAIL = import.meta.env.VITE_SUPER_ADMIN_EMAIL

    /* ------- 1) SUPER ADMIN → Supabase Auth ------- */
    if (SUPER_ADMIN_EMAIL && email === SUPER_ADMIN_EMAIL) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })

      if (error) {
        setError("Identifiants Super Admin incorrects.")
        setLoading(false)
        return
      }

      const session = {
        id: data.user.id,
        email: data.user.email,
        role: 'super_admin',
        nom_complet: 'Super Admin',
      }
      localStorage.setItem('kananga_user', JSON.stringify(session))
      
      await supabase.from('audit_logs').insert([{
        user_id: session.id,
        nom_complet: session.nom_complet,
        action: 'Connexion',
        details: `Le Super Admin s'est connecté.`
      }])

      setLoading(false)
      navigate('/dashboard')
      return
    }

    /* ------- 2) AUTRES → fonction SQL login_user ------- */
    const { data, error } = await supabase.rpc('login_user', {
      p_email: email,
      p_password: password,
    })

    if (error) {
      setError("Erreur de connexion au serveur.")
      setLoading(false)
      return
    }

    if (!data.success) {
      setError(data.message)
      setLoading(false)
      return
    }

    localStorage.setItem('kananga_user', JSON.stringify(data.user))

    await supabase.from('audit_logs').insert([{
      user_id: data.user.id,
      nom_complet: data.user.nom_complet,
      action: 'Connexion',
      details: `L'utilisateur s'est connecté avec le rôle ${data.user.role}`
    }])

    switch (data.user.role) {
      case 'bourgmestre':
        navigate('/bourgmestre')
        break
      case 'mairie':
      case 'maire':
        navigate('/mairie')
        break
      case 'agent':
        navigate('/agent')
        break
      default:
        navigate('/dashboard')
    }
  }

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col items-center justify-center p-4">
      <div className="bg-white p-8 rounded-xl shadow-lg max-w-md w-full">
        
        <div className="text-center mb-8">
          <h2 className="text-2xl font-bold text-gray-800">Connexion</h2>
          {/* 👇 TEXTE MODIFIÉ ICI */}
          <p className="text-gray-500 text-sm mt-2 font-medium">Plateforme d'État Civil de Kananga</p>
          <p className="text-gray-400 text-xs mt-1">Accédez à votre espace de travail sécurisé</p>
        </div>

        {error && <div className="bg-red-100 text-red-700 p-3 rounded-lg mb-4 text-sm text-center">{error}</div>}

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Adresse Email</label>
            <input 
              type="email" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
              required
              // force rebuild
              placeholder="Ex: agent@kananga.cd"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Mot de passe</label>
            
            <div className="relative">
              <input 
                type={showPassword ? "text" : "password"} 
                value={password} 
                onChange={(e) => setPassword(e.target.value)} 
                required
                minLength={6}
                placeholder="••••••••"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500 hover:text-gray-700"
              >
                {showPassword ? (
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88" />
                  </svg>
                ) : (
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-5 h-5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                )}
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Mot de passe oublié ? Contactez l'Administrateur.
            </p>
          </div>

          <button type="submit" disabled={loading} className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition disabled:bg-blue-400 mt-2 shadow-sm">
            {loading ? 'Connexion en cours...' : 'Se connecter'}
          </button>
        </form>

        <div className="mt-8 text-center">
          <Link to="/register" className="text-sm font-medium text-blue-600 hover:underline">
            Créer un nouveau compte
          </Link>
        </div>

      </div>
    </div>
  )
}