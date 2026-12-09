import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function VerifierActe() {
  const { numeroSuivi } = useParams()
  const [acte, setActe] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const fetchActe = async () => {
      try {
        const { data, error } = await supabase
          .from('actes')
          .select('numero_suivi, numero_acte, enfant_nom, enfant_prenom, enfant_date_naissance, enfant_lieu_naissance, date_validation, statut, communes(nom)')
          .eq('numero_suivi', numeroSuivi)
          .single()

        if (error) throw error
        if (!data) throw new Error("Acte introuvable")
        if (data.statut !== 'valide' && data.statut !== 'imprime') {
          throw new Error("Cet acte n'a pas encore été validé")
        }

        setActe(data)
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    fetchActe()
  }, [numeroSuivi])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Vérification en cours...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-red-50 p-6">
        <div className="bg-white rounded-xl shadow-lg p-8 max-w-md text-center">
          <div className="text-5xl mb-4">❌</div>
          <h1 className="text-xl font-bold text-red-600 mb-2">Acte non valide</h1>
          <p className="text-gray-600">{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-green-50 p-6">
      <div className="bg-white rounded-xl shadow-lg p-8 max-w-lg w-full">
        <div className="text-5xl mb-4 text-center">✅</div>
        <h1 className="text-xl font-bold text-green-700 text-center mb-4">Acte authentique</h1>
        <div className="space-y-2 text-sm text-gray-800">
          <p><span className="font-semibold">N° de suivi :</span> {acte.numero_suivi}</p>
          <p><span className="font-semibold">N° d'acte :</span> {acte.numero_acte}</p>
          <p><span className="font-semibold">Commune :</span> {acte.communes?.nom}</p>
          <p><span className="font-semibold">Enfant :</span> {acte.enfant_nom?.toUpperCase()} {acte.enfant_prenom}</p>
          <p><span className="font-semibold">Né(e) le :</span> {new Date(acte.enfant_date_naissance).toLocaleDateString('fr-FR')}</p>
          <p><span className="font-semibold">À :</span> {acte.enfant_lieu_naissance}</p>
          <p><span className="font-semibold">Validé le :</span> {new Date(acte.date_validation).toLocaleDateString('fr-FR')}</p>
        </div>
      </div>
    </div>
  )
}