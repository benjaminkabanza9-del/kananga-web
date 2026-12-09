import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'

export default function ConfigCommune() {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const user = JSON.parse(localStorage.getItem('kananga_user'))

  const [formData, setFormData] = useState({
    district: 'Kananga',
    chefferie: 'Kananga',
    bureau_principal: '',
    bureau_secondaire: ''
  })

  useEffect(() => {
    async function fetchConfig() {
      if (!user?.commune_id) return
      const { data } = await supabase.from('communes').select('*').eq('id', user.commune_id).single()
      if (data) {
        setFormData({
          district: data.district || 'Kananga',
          chefferie: data.chefferie || 'Kananga',
          bureau_principal: data.bureau_principal || '',
          bureau_secondaire: data.bureau_secondaire || ''
        })
      }
      setLoading(false)
    }
    fetchConfig()
  }, [user])

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    setSuccess(false)

    const { error } = await supabase
      .from('communes')
      .update({
        district: formData.district,
        chefferie: formData.chefferie,
        bureau_principal: formData.bureau_principal,
        bureau_secondaire: formData.bureau_secondaire
      })
      .eq('id', user.commune_id)

    if (!error) setSuccess(true)
    setSaving(false)
    setTimeout(() => setSuccess(false), 3000)
  }

  if (loading) return <div className="p-4 text-gray-500">Chargement...</div>

  return (
    <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
      <h2 className="text-lg font-bold text-gray-800 mb-4">Configuration de la Commune</h2>
      <p className="text-sm text-gray-500 mb-6">Ces informations apparaîtront automatiquement sur tous les actes de votre commune.</p>
      
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">District</label>
            <input type="text" name="district" value={formData.district} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Chefferie / Cité</label>
            <input type="text" name="chefferie" value={formData.chefferie} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Bureau Principal</label>
            <input type="text" name="bureau_principal" value={formData.bureau_principal} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Ex: KANANGA" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Bureau Secondaire</label>
            <input type="text" name="bureau_secondaire" value={formData.bureau_secondaire} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Ex: SNCC" />
          </div>
        </div>
        
        <div className="flex items-center gap-4 pt-4">
          <button type="submit" disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-semibold transition">
            {saving ? 'Enregistrement...' : 'Enregistrer la configuration'}
          </button>
          {success && <span className="text-green-600 text-sm font-semibold">✅ Configuration enregistrée !</span>}
        </div>
      </form>
    </div>
  )
}