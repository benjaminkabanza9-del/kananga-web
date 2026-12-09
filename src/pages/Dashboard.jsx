import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'

export default function Dashboard() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('stats') 
  const navigate = useNavigate()

  // États formulaire création
  const [newEmail, setNewEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newNom, setNewNom] = useState('')
  const [newRole, setNewRole] = useState('agent')
  const [newCommuneId, setNewCommuneId] = useState('')
  const [message, setMessage] = useState(null)
  const [communesList, setCommunesList] = useState([])

  // États liste des utilisateurs
  const [usersList, setUsersList] = useState([])
  const [loadingUsers, setLoadingUsers] = useState(false)

  // 🔥 ÉTATS POUR LES MODALES 🔥
  const [modalAction, setModalAction] = useState(null) 
  const [modalPassword, setModalPassword] = useState(null) 
  const [newPasswordInput, setNewPasswordInput] = useState('')
  const [modalSuccess, setModalSuccess] = useState(null) 

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        navigate('/login')
        return
      }
      setUser(session.user)
      setLoading(false)
    }
    checkUser()
    
    const fetchCommunes = async () => {
      const { data } = await supabase.from('communes').select('*')
      if (data) setCommunesList(data)
    }
    fetchCommunes()
  }, [navigate])

  useEffect(() => {
    if (activeTab === 'users') {
      fetchUsers()
    }
  }, [activeTab])

  const fetchUsers = async () => {
    setLoadingUsers(true)
    const { data, error } = await supabase
      .from('profiles')
      .select(`
        *,
        communes ( nom )
      `)
      .order('created_at', { ascending: false })

    if (!error && data) {
      setUsersList(data)
    } else if (error) {
      console.error("Erreur chargement users:", error)
    }
    setLoadingUsers(false)
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    localStorage.removeItem('kananga_user')
    navigate('/login')
  }

  // Création d'utilisateur avec validation de 6 caractères
  const handleCreateUser = async (e) => {
    e.preventDefault()
    setMessage(null)
    
    // 👇 VÉRIFICATION DE SÉCURITÉ ICI
    if (newPassword.length < 6) {
      setMessage({ type: 'error', text: "Le mot de passe doit contenir au moins 6 caractères." })
      return
    }

    const communeToSend = (newRole === 'bourgmestre' || newRole === 'agent') ? newCommuneId : null

    const { data, error } = await supabase.rpc('register_user', {
      p_email: newEmail,
      p_password: newPassword,
      p_nom_complet: newNom,
      p_role: newRole,
      p_commune_id: communeToSend
    })

    if (error) {
      setMessage({ type: 'error', text: "Erreur : " + error.message })
      return
    }
    
    if (!data.success) {
      setMessage({ type: 'error', text: data.message })
      return
    }

    setMessage({ type: 'success', text: "Compte créé avec succès ! Il est en attente de validation." })
    setNewEmail('')
    setNewPassword('')
    setNewNom('')
    setNewCommuneId('')
    setNewRole('agent')
    fetchUsers()
  }

  const handleUpdateStatus = (userId, newStatut) => {
    let title = newStatut === 'actif' ? "Valider le compte" : "Bloquer le compte"
    let text = newStatut === 'actif' 
      ? "Voulez-vous vraiment valider/débloquer ce compte ?" 
      : "Bloquer ce compte ? L'utilisateur ne pourra plus se connecter."

    setModalAction({
      title,
      text,
      onConfirm: async () => {
        const { error } = await supabase
          .from('profiles')
          .update({ statut: newStatut })
          .eq('id', userId)

        if (error) {
          setModalAction({ title: "Erreur", text: error.message, isError: true })
        } else {
          fetchUsers()
          setModalAction({ 
            title: "Succès", 
            text: `Le compte a été ${newStatut === 'actif' ? 'validé/débloqué' : 'bloqué'} avec succès.`, 
            isSuccess: true 
          })
        }
      }
    })
  }

  const handleResetPassword = (userId, nom, role, commune) => {
    setNewPasswordInput('')
    setModalSuccess(null) // On nettoie les anciens messages
    setModalPassword({ userId, nom, role, commune })
  }

  // Réinitialisation avec validation de 6 caractères
  const submitNewPassword = async () => {
    // 👇 VÉRIFICATION DE SÉCURITÉ ICI
    if (newPasswordInput.length < 6) {
      setModalSuccess({ type: 'error', text: "Le mot de passe doit contenir au moins 6 caractères." })
      return
    }

    const { error } = await supabase.rpc('reset_user_password', { 
      p_user_id: modalPassword.userId,
      p_new_password: newPasswordInput 
    })

    if (error) {
      setModalSuccess({ type: 'error', text: "Erreur : " + error.message })
    } else {
      setModalSuccess({ type: 'success', text: "Mot de passe réinitialisé avec succès !" })
      setNewPasswordInput('')
    }
  }

  const handleDeleteUser = (userId) => {
    setModalAction({
      title: "Supprimer le compte",
      text: "⚠️ ATTENTION : Supprimer définitivement ce compte ? Cette action est irréversible.",
      isDanger: true,
      onConfirm: async () => {
        const { error } = await supabase
          .from('profiles')
          .delete()
          .eq('id', userId)

        if (error) {
          setModalAction({ title: "Erreur", text: error.message, isError: true })
        } else {
          fetchUsers()
          setModalAction({ 
            title: "Succès", 
            text: "Le compte a été supprimé avec succès.", 
            isSuccess: true 
          })
        }
      }
    })
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center text-xl">Chargement...</div>

  return (
    <div className="min-h-screen bg-gray-100 flex relative">
      
      {/* 🔥 MODALE ACTION (Confirmation & Succès) 🔥 */}
      {modalAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-white/30 backdrop-blur-sm transition-opacity"
            onClick={() => setModalAction(null)}
          ></div>
          
          <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 relative z-10 border border-gray-100 animate-fade-in">
            
            {modalAction.isSuccess ? (
              <div className="text-center">
                <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100 mb-4">
                  <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-gray-800 mb-2">Succès !</h3>
                <p className="text-gray-600 mb-6">{modalAction.text}</p>
                <button 
                  onClick={() => setModalAction(null)}
                  className="w-full px-4 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition"
                >
                  OK
                </button>
              </div>
            ) : modalAction.isError ? (
              <div className="text-center">
                 <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
                  <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </div>
                <h3 className="text-lg font-bold text-gray-800 mb-2">Erreur</h3>
                <p className="text-gray-600 mb-6">{modalAction.text}</p>
                <button 
                  onClick={() => setModalAction(null)}
                  className="w-full px-4 py-2 text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition"
                >
                  Fermer
                </button>
              </div>
            ) : (
              <>
                <h3 className="text-lg font-bold text-gray-800 mb-2">{modalAction.title}</h3>
                <p className="text-gray-600 mb-6">{modalAction.text}</p>
                <div className="flex justify-end space-x-3">
                  <button 
                    onClick={() => setModalAction(null)}
                    className="px-4 py-2 text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition"
                  >
                    Annuler
                  </button>
                  <button 
                    onClick={modalAction.onConfirm}
                    className={`px-4 py-2 text-white rounded-lg font-medium transition ${modalAction.isDanger ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}
                  >
                    Confirmer
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 🔥 MODALE MOT DE PASSE 🔥 */}
      {modalPassword && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-white/30 backdrop-blur-sm transition-opacity"
            onClick={() => {
              setModalPassword(null)
              setModalSuccess(null)
            }}
          ></div>
          
          <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 relative z-10 border border-gray-100 animate-fade-in">
            
            {modalSuccess ? (
              <div className="text-center">
                <div className={`mx-auto flex items-center justify-center h-12 w-12 rounded-full mb-4 ${modalSuccess.type === 'success' ? 'bg-green-100' : 'bg-red-100'}`}>
                  {modalSuccess.type === 'success' ? (
                    <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  )}
                </div>
                <h3 className="text-lg font-bold text-gray-800 mb-2">
                  {modalSuccess.type === 'success' ? 'Succès !' : 'Erreur'}
                </h3>
                <p className="text-gray-600 mb-6">{modalSuccess.text}</p>
                <button 
                  onClick={() => {
                    setModalPassword(null)
                    setModalSuccess(null)
                  }}
                  className="w-full px-4 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition"
                >
                  OK
                </button>
              </div>
            ) : (
              <>
                <h3 className="text-lg font-bold text-gray-800 mb-4">Nouveau mot de passe</h3>
                
                <div className="bg-gray-50 p-3 rounded-lg mb-6 text-sm border border-gray-100">
                  <p className="text-gray-500 mb-1">Utilisateur :</p>
                  <p className="font-bold text-gray-800 text-base mb-1">{modalPassword.nom}</p>
                  <p className="text-gray-600 flex items-center gap-2">
                    <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded text-xs font-semibold uppercase">
                      {modalPassword.role === 'bourgmestre' ? 'Bourgmestre' : 
                       modalPassword.role === 'agent' ? 'Agent de l\'État Civil' : 
                       modalPassword.role === 'mairie' ? 'Mairie Centrale' : modalPassword.role}
                    </span>
                    {modalPassword.commune && (
                      <span className="text-gray-500">📍 {modalPassword.commune}</span>
                    )}
                  </p>
                </div>
                
                <input 
                  type="text" 
                  value={newPasswordInput} 
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder="Entrez le nouveau mot de passe"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none mb-2"
                  autoFocus
                />
                {/* 👇 AJOUT DU TEXTE D'AIDE */}
                <p className="text-xs text-gray-500 mb-6">Minimum 6 caractères.</p>

                <div className="flex justify-end space-x-3">
                  <button 
                    onClick={() => setModalPassword(null)}
                    className="px-4 py-2 text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition"
                  >
                    Annuler
                  </button>
                  <button 
                    onClick={submitNewPassword}
                    className="px-4 py-2 text-white bg-purple-600 hover:bg-purple-700 rounded-lg font-medium transition"
                  >
                    Enregistrer
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Sidebar */}
      <div className="w-64 bg-blue-900 text-white flex flex-col">
        <div className="p-4 text-center border-b border-blue-800">
          <h1 className="text-xl font-bold">Kananga Admin</h1>
          <p className="text-xs text-blue-300 mt-1">{user?.email}</p>
        </div>
        
        <nav className="flex-1 p-4 space-y-2">
          <button onClick={() => setActiveTab('stats')} className={`w-full text-left px-4 py-2 rounded-lg transition ${activeTab === 'stats' ? 'bg-blue-700' : 'hover:bg-blue-800'}`}>
            📊 Tableau de bord
          </button>
          <button onClick={() => setActiveTab('users')} className={`w-full text-left px-4 py-2 rounded-lg transition ${activeTab === 'users' ? 'bg-blue-700' : 'hover:bg-blue-800'}`}>
            👥 Gestion des comptes
          </button>
        </nav>

        <div className="p-4 border-t border-blue-800">
          <button onClick={handleLogout} className="w-full bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg text-sm font-semibold transition">
            Déconnexion
          </button>
        </div>
      </div>

      {/* Contenu */}
      <div className="flex-1 p-8 overflow-y-auto">
        
        {/* VUE STATISTIQUES */}
        {activeTab === 'stats' && (
          <div className="bg-white p-6 rounded-xl shadow-lg">
            <h2 className="text-2xl font-bold text-gray-800 mb-2">Bienvenue, Administrateur</h2>
            <p className="text-gray-600 mb-6">Vue d'ensemble de la plateforme.</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
              <div className="bg-blue-50 p-6 rounded-lg border border-blue-200">
                <h3 className="text-lg font-bold text-blue-800 mb-2">Demandes en attente</h3>
                <p className="text-3xl font-bold text-blue-600">0</p>
              </div>
              <div className="bg-green-50 p-6 rounded-lg border border-green-200">
                <h3 className="text-lg font-bold text-green-800 mb-2">Actes validés</h3>
                <p className="text-3xl font-bold text-green-600">0</p>
              </div>
            </div>
          </div>
        )}

        {/* VUE GESTION DES COMPTES */}
        {activeTab === 'users' && (
          <div className="space-y-8">
            
            {/* Formulaire de création */}
            <div className="bg-white p-6 rounded-xl shadow-lg">
              <h2 className="text-2xl font-bold text-gray-800 mb-6">Créer un nouvel utilisateur</h2>
              
              {message && (
                <div className={`p-3 rounded-lg mb-4 text-sm ${message.type === 'error' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                  {message.text}
                </div>
              )}

              <form onSubmit={handleCreateUser} className="space-y-4 max-w-lg">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Nom Complet</label>
                    <input type="text" value={newNom} onChange={(e) => setNewNom(e.target.value)} required className="w-full px-4 py-2 border rounded-lg" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                    <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required className="w-full px-4 py-2 border rounded-lg" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Mot de passe</label>
                    <input 
                      type="password" 
                      value={newPassword} 
                      onChange={(e) => setNewPassword(e.target.value)} 
                      required 
                      minLength={6} 
                      className="w-full px-4 py-2 border rounded-lg" 
                    />
                    {/* 👇 AJOUT DU TEXTE D'AIDE ICI AUSSI */}
                    <p className="text-xs text-gray-500 mt-1">Minimum 6 caractères.</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Rôle</label>
                    <select value={newRole} onChange={(e) => setNewRole(e.target.value)} className="w-full px-4 py-2 border rounded-lg bg-white">
                      <option value="agent">Agent de l'État Civil</option>
                      <option value="bourgmestre">Bourgmestre</option>
                      <option value="mairie">Mairie Centrale</option>
                    </select>
                  </div>
                </div>
                
                {(newRole === 'bourgmestre' || newRole === 'agent') && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Commune affectée</label>
                    <select value={newCommuneId} onChange={(e) => setNewCommuneId(e.target.value)} required className="w-full px-4 py-2 border rounded-lg bg-white">
                      <option value="">Sélectionner...</option>
                      {communesList.map(c => (
                        <option key={c.id} value={c.id}>{c.nom}</option>
                      ))}
                    </select>
                  </div>
                )}

                <button type="submit" className="bg-blue-600 text-white py-3 px-6 rounded-lg font-semibold hover:bg-blue-700 transition">
                  Créer le compte
                </button>
              </form>
            </div>

            {/* Tableau des utilisateurs */}
            <div className="bg-white p-6 rounded-xl shadow-lg">
              <h2 className="text-2xl font-bold text-gray-800 mb-6">Liste des comptes</h2>
              
              {loadingUsers ? (
                <p>Chargement des comptes...</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-100 border-b">
                        <th className="p-3 text-sm font-semibold text-gray-600">Nom</th>
                        <th className="p-3 text-sm font-semibold text-gray-600">Email</th>
                        <th className="p-3 text-sm font-semibold text-gray-600">Rôle</th>
                        <th className="p-3 text-sm font-semibold text-gray-600">Commune</th>
                        <th className="p-3 text-sm font-semibold text-gray-600">Statut</th>
                        <th className="p-3 text-sm font-semibold text-gray-600">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {usersList.map((u) => {
                        const isSuperAdmin = u.role === 'super_admin'
                        const isMairie = u.role === 'mairie'
                        
                        return (
                          <tr key={u.id} className="border-b hover:bg-gray-50">
                            <td className="p-3 font-medium text-gray-800">{u.nom_complet || 'N/A'}</td>
                            <td className="p-3 text-gray-600">{u.email_utilisateur}</td>
                            <td className="p-3">
                              <span className={`px-2 py-1 rounded-full text-xs font-semibold uppercase ${
                                isSuperAdmin ? 'bg-purple-100 text-purple-700' : 
                                isMairie ? 'bg-orange-100 text-orange-700' : 
                                'bg-blue-100 text-blue-700'
                              }`}>
                                {u.role || 'N/A'}
                              </span>
                            </td>
                            <td className="p-3 text-gray-600">{u.communes?.nom || '-'}</td>
                            <td className="p-3">
                              {u.statut === 'en_attente' && <span className="px-2 py-1 bg-yellow-100 text-yellow-700 rounded-full text-xs font-bold">EN ATTENTE</span>}
                              {u.statut === 'actif' && <span className="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold">ACTIF</span>}
                              {u.statut === 'bloque' && <span className="px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs font-bold">BLOQUÉ</span>}
                            </td>
                            <td className="p-3 flex flex-wrap gap-2">
                              {isSuperAdmin ? (
                                <span className="text-xs text-gray-400 italic py-1">Compte protégé</span>
                              ) : (
                                <>
                                  {u.statut === 'en_attente' && (
                                    <button onClick={() => handleUpdateStatus(u.id, 'actif')} className="px-3 py-1 rounded text-xs font-semibold text-white bg-green-600 hover:bg-green-700">
                                      Valider
                                    </button>
                                  )}
                                  {u.statut === 'actif' && (
                                    <button onClick={() => handleUpdateStatus(u.id, 'bloque')} className="px-3 py-1 rounded text-xs font-semibold text-white bg-orange-500 hover:bg-orange-600">
                                      Bloquer
                                    </button>
                                  )}
                                  {u.statut === 'bloque' && (
                                    <button onClick={() => handleUpdateStatus(u.id, 'actif')} className="px-3 py-1 rounded text-xs font-semibold text-white bg-blue-500 hover:bg-blue-600">
                                      Débloquer
                                    </button>
                                  )}
                                  <button onClick={() => handleResetPassword(u.id, u.nom_complet || u.email_utilisateur, u.role, u.communes?.nom)} className="px-3 py-1 rounded text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700">
                                    Réinit. Mot de passe
                                  </button>
                                  <button onClick={() => handleDeleteUser(u.id)} className="px-3 py-1 rounded text-xs font-semibold text-white bg-red-600 hover:bg-red-700">
                                    Supprimer
                                  </button>
                                </>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                  {usersList.length === 0 && <p className="text-center text-gray-500 mt-4">Aucun utilisateur trouvé.</p>}
                </div>
              )}
            </div>

          </div>
        )}

      </div>
    </div>
  )
}