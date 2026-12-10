import { useRef } from 'react'
import QRCodeImage from '../components/QRCodeImage'

export default function ActePrint({ acte, onClose }) {
  const printRef = useRef()
  const handlePrint = () => window.print()

  const formatNom = (nomComplet) => {
    if (!nomComplet) return ""
    const mots = nomComplet.trim().split(/\s+/)
    if (mots.length === 0) return ""
    const prenom = mots[0].charAt(0).toUpperCase() + mots[0].slice(1).toLowerCase()
    const nom = mots.slice(1).join(' ').toUpperCase()
    return nom ? `${prenom} ${nom}` : prenom
  }

  const nombreEnLettres = (n) => {
    const unites = ['', 'UN', 'DEUX', 'TROIS', 'QUATRE', 'CINQ', 'SIX', 'SEPT', 'HUIT', 'NEUF', 'DIX', 'ONZE', 'DOUZE', 'TREIZE', 'QUATORZE', 'QUINZE', 'SEIZE', 'DIX-SEPT', 'DIX-HUIT', 'DIX-NEUF']
    const dizaines = ['', 'DIX', 'VINGT', 'TRENTE', 'QUARANTE', 'CINQUANTE', 'SOIXANTE', 'SOIXANTE-DIX', 'QUATRE-VINGT', 'QUATRE-VINGT-DIX']
    if (n < 20) return unites[n]
    const d = Math.floor(n / 10)
    const u = n % 10
    if (d === 7 || d === 9) {
      return dizaines[d - 1] + '-' + (u === 1 ? 'ET-ONZE' : unites[10 + u])
    }
    return dizaines[d] + (u > 0 ? '-' + unites[u] : '')
  }

  const jourEnOrdinal = (jour) => {
    const ordinaux = ['', 'PREMIER', 'DEUXIÈME', 'TROISIÈME', 'QUATRIÈME', 'CINQUIÈME', 'SIXIÈME', 'SEPTIÈME', 'HUITIÈME', 'NEUVIÈME', 'DIXIÈME', 'ONZIÈME', 'DOUZIÈME', 'TREIZIÈME', 'QUATORZIÈME', 'QUINZIÈME', 'SEIZIÈME', 'DIX-SEPTIÈME', 'DIX-HUITIÈME', 'DIX-NEUVIÈME', 'VINGTIÈME', 'VINGT-ET-UNIÈME', 'VINGT-DEUXIÈME', 'VINGT-TROISIÈME', 'VINGT-QUATRIÈME', 'VINGT-CINQUIÈME', 'VINGT-SIXIÈME', 'VINGT-SEPTIÈME', 'VINGT-HUITIÈME', 'VINGT-NEUVIÈME', 'TRENTIÈME', 'TRENTE-ET-UNIÈME']
    return ordinaux[jour] || jour.toString()
  }

  const dateActe = new Date(acte?.date_validation || acte?.created_at || Date.now())
  const jour = dateActe.getDate()
  const mois = dateActe.toLocaleString('fr-FR', { month: 'long' }).toUpperCase()
  const annee = dateActe.getFullYear()
  const heure = dateActe.getHours().toString().padStart(2, '0')

  const dateNais = new Date(acte?.enfant_date_naissance || Date.now())
  const jourNais = dateNais.getDate().toString().padStart(2, '0')
  const moisNais = dateNais.toLocaleString('fr-FR', { month: 'long' })
  const anneeNais = dateNais.getFullYear()

  const formatDate = (dateString) => {
    if (!dateString) return ''
    const d = new Date(dateString)
    return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth() + 1).toString().padStart(2, '0')}/${d.getFullYear()}`
  }

  const bourgmestreProfile = acte?.communes?.profiles?.find(p => p.role === 'bourgmestre')
  const nomBourgmestre = bourgmestreProfile ? bourgmestreProfile.nom_complet : ""

  const verificationUrl = acte?.numero_suivi
    ? `${window.location.origin}/verifier/${acte.numero_suivi}`
    : window.location.origin

  const Ligne = ({ label, value }) => (
    <div className="flex items-end mb-1 leading-[1.25] text-[12px] font-bold capitalize w-full">
      <span className="shrink-0 whitespace-nowrap mr-1">{label} :</span>
      <div className="flex-1 border-b border-dotted border-black flex items-end justify-start pb-0.5 relative">
        <span className="px-2">{value}</span>
      </div>
    </div>
  )

  const Dotted = ({ children, width = "flex-1" }) => (
    <span className={`border-b border-dotted border-black mx-1 font-bold pb-0.5 ${width} flex items-end justify-start text-left pl-2`}>
      {children || '\u00A0'}
    </span>
  )

  return (
    <div className="fixed inset-0 bg-black/60 z-50 overflow-y-auto print:bg-white print:static print:overflow-visible">
      <style type="text/css" media="print">
        {`
          @page { size: A4 portrait; margin: 0; }
          body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          
          .qr-print, .qr-print img {
            display: block !important;
            visibility: visible !important;
            opacity: 1 !important;
          }
          .qr-print img {
            width: 90px !important;
            height: 90px !important;
          }
        `}
      </style>

      <div className="sticky top-0 z-50 bg-gray-900/80 backdrop-blur-sm p-4 flex justify-center gap-4 print:hidden">
        <button onClick={handlePrint} className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg font-bold transition flex items-center gap-2 shadow-lg">
          🖨️ Imprimer
        </button>
        <button onClick={onClose} className="bg-gray-200 hover:bg-gray-300 text-gray-800 px-6 py-2 rounded-lg font-bold transition shadow-lg">
          Fermer
        </button>
      </div>

      <div className="flex justify-center p-4 print:p-0 w-full">
        
        <div 
          ref={printRef}
          className="w-[21cm] h-[29.7cm] shadow-2xl print:shadow-none print:w-[21cm] print:h-[29.7cm] relative text-black font-serif bg-white overflow-hidden shrink-0"
        >
          {/* 🛑 L'IMAGE DE FOND EST ICI (NE PAS TOUCHER) 🛑 */}
          <img 
            src="/acte_ok.jpeg" 
            alt="Fond Acte" 
            className="absolute inset-0 w-full h-full object-cover z-0 pointer-events-none"
            style={{ WebkitPrintColorAdjust: 'exact', printColorAdjust: 'exact' }}
          />

          {/* CONTENU (Z-INDEX 10 POUR PASSER AU-DESSUS DE L'IMAGE) */}
          <div className="w-full h-full p-[2cm] flex flex-col relative z-10">
            
            <div className="flex justify-between items-start w-full mb-2">
              <div className="w-[12cm]">
                <h2 className="font-bold text-[13px] uppercase mb-1">République Démocratique du Congo</h2>
                <Ligne label="Province de" value="KASAÏ CENTRAL" />
                <Ligne label="Ville de" value="KANANGA" />
                {/* 👇 MODIFICATION ICI : Suppression des || "KANANGA" */}
                <Ligne label="District de" value={acte?.communes?.district?.toUpperCase() || ""} />
                <Ligne label="Territoire / Commune de" value={acte?.communes?.nom?.toUpperCase() || ""} />
                <Ligne label="Chefferie / secteur ou Cité de" value={acte?.communes?.chefferie?.toUpperCase() || ""} />
                <Ligne label="Bureau Principal de l'État civil de" value={acte?.communes?.bureau_principal?.toUpperCase() || ""} />
                <Ligne label="Bureau secondaire de l'État civil de" value={acte?.communes?.bureau_secondaire?.toUpperCase() || ""} />
              </div>

              <div className="w-[4cm] flex flex-col items-start pt-4 pl-4 mt-6">
                <span className="font-bold text-[11px] mb-1 capitalize">Volet</span>
                <div className="w-32 h-20 bg-[#007fff] relative flex items-center justify-center border border-gray-400 overflow-hidden shadow-sm">
                  <div className="absolute w-[200%] h-8 bg-[#f7d618] top-1/2 -translate-y-1/2 -rotate-[30deg]"></div>
                  <div className="absolute w-[200%] h-5 bg-[#ce1021] top-1/2 -translate-y-1/2 -rotate-[30deg]"></div>
                  <div className="absolute top-1 left-2 text-[#f7d618] text-3xl z-10">★</div>
                </div>
              </div>
            </div>

            <div className="flex items-end justify-between -mt-2 gap-4 font-bold text-[12px] capitalize w-[12cm]">
              <div className="flex items-end w-[35%]">
                <span className="mr-1 whitespace-nowrap">Acte n° :</span>
                <div className="flex-1 border-b border-dotted border-black flex items-end justify-start pb-0.5">
                  <span className="px-2 whitespace-nowrap uppercase">{acte?.numero_acte || ''}</span>
                </div>
              </div>
              <div className="flex items-end w-[25%]">
                <span className="mr-1 whitespace-nowrap">Volume :</span>
                <div className="flex-1 border-b border-dotted border-black flex items-end justify-start pb-0.5">
                  <span className="px-2 whitespace-nowrap">{acte?.volume_acte || ''}</span>
                </div>
              </div>
              <div className="flex items-end w-[25%]">
                <span className="mr-1 whitespace-nowrap">Folio n° :</span>
                <div className="flex-1 border-b border-dotted border-black flex items-end justify-start pb-0.5">
                  <span className="px-2 whitespace-nowrap">{acte?.folio_acte || ''}</span>
                </div>
              </div>
            </div>

            <div className="text-center mt-8 mb-3">
              <h1 className="text-2xl font-bold uppercase tracking-wider inline-block underline underline-offset-4">
                Acte de Naissance
              </h1>
            </div>

            <div className="space-y-1 text-[13px] leading-[1.25] w-full flex flex-col">
              
              <div className="flex flex-wrap items-end w-full">
                <span className="shrink-0">L'an deux mille</span>
                <Dotted className="w-40">{nombreEnLettres(annee % 100)}</Dotted>
                <span className="shrink-0">le</span>
                <Dotted className="w-32">{jourEnOrdinal(jour)}</Dotted>
                <span className="shrink-0">jour du mois</span>
              </div>

              <div className="flex flex-wrap items-end w-full mt-1">
                <span className="shrink-0">de</span>
                <Dotted className="flex-1">{mois}</Dotted>
                <span className="shrink-0">, à</span>
                <Dotted className="w-32">{heure}</Dotted>
                <span className="shrink-0 ml-auto">heures</span>
                <Dotted className="w-24"></Dotted>
              </div>

              <div className="flex flex-wrap items-end mt-1 w-full">
                <span className="shrink-0">Par devant nous *</span>
                <Dotted className="flex-1">{formatNom(nomBourgmestre)}</Dotted>
              </div>

              <div className="flex flex-wrap items-end w-full">
                <span className="shrink-0">Officier de l'État civil de</span>
                <Dotted className="flex-1">{acte?.communes?.nom?.toUpperCase() || ''}</Dotted>
              </div>

              <div className="flex flex-wrap items-end w-full mt-1">
                <span className="shrink-0">A comparu</span>
                <Dotted className="flex-1">{formatNom(acte?.declarant_nom)}</Dotted>
                <span className="shrink-0">en qualité de</span>
                <Dotted className="w-40">{acte?.declarant_qualite || ''}</Dotted>
              </div>

              <div className="flex flex-wrap items-end w-full">
                <span className="shrink-0">Né(e) à *</span>
                <Dotted className="flex-1">{acte?.declarant_lieu_naissance?.toUpperCase() || ''}</Dotted>
                <span className="shrink-0">le</span>
                <Dotted className="w-40">{formatDate(acte?.declarant_date_naissance)}</Dotted>
              </div>

              <div className="flex flex-wrap items-end w-full">
                <Dotted className="w-24">................</Dotted>
                <span className="shrink-0 mx-2">Profession</span>
                <Dotted className="flex-1">{acte?.declarant_profession || ''}</Dotted>
              </div>

              <div className="flex flex-wrap items-end w-full">
                <span className="shrink-0">Résidant à</span>
                <Dotted className="flex-1">{acte?.declarant_residence?.toUpperCase() || ''}</Dotted>
              </div>

              <div className="flex flex-wrap items-end w-full">
                <span className="shrink-0">Le quel (quelle) nous a déclaré ce qui suit :</span>
                <Dotted className="flex-1">{''}</Dotted>
              </div>

              <div className="flex flex-wrap items-end w-full mt-1">
                <span className="shrink-0">Le</span>
                <Dotted className="w-32">{jourNais}</Dotted>
                <span className="shrink-0">jour du mois de</span>
                <Dotted className="flex-1">{moisNais}</Dotted>
                <span className="shrink-0">de l'année</span>
                <Dotted className="w-24">{anneeNais}</Dotted>
              </div>

              <div className="flex flex-wrap items-end w-full">
                <span className="shrink-0">est né à</span>
                <Dotted className="flex-1">{acte?.enfant_lieu_naissance?.toUpperCase() || ''}</Dotted>
                <span className="shrink-0">un enfant de sexe</span>
                <Dotted className="w-32">{acte?.enfant_sexe === 'M' ? 'Masculin' : 'Féminin'}</Dotted>
              </div>

              <div className="flex flex-wrap items-end w-full">
                <span className="shrink-0">nommé</span>
                <Dotted className="flex-1">{acte?.enfant_nom?.toUpperCase()} {acte?.enfant_prenom}</Dotted>
              </div>

              <div className="flex flex-wrap items-end w-full mt-1">
                <span className="shrink-0">fils (fille) de *</span>
                <Dotted className="flex-1">{formatNom(acte?.pere_nom)}</Dotted>
                <span className="shrink-0">né à</span>
                <Dotted className="w-40">{acte?.pere_lieu_naissance?.toUpperCase() || ''}</Dotted>
              </div>

              <div className="flex flex-wrap items-end w-full">
                <span className="shrink-0">le</span>
                <Dotted className="w-32">{formatDate(acte?.pere_date_naissance)}</Dotted>
                <span className="shrink-0">nationalité</span>
                <Dotted className="w-24">{acte?.pere_nationalite || ''}</Dotted>
                <span className="shrink-0">profession</span>
                <Dotted className="flex-1">{acte?.pere_profession || ''}</Dotted>
              </div>

              <div className="flex flex-wrap items-end w-full">
                <span className="shrink-0">résident à</span>
                <Dotted className="flex-1">{acte?.pere_residence?.toUpperCase() || ''}</Dotted>
                <span className="shrink-0">et de</span>
                <Dotted className="w-40">{''}</Dotted>
              </div>

              <div className="flex flex-wrap items-end w-full mt-1">
                <Dotted className="w-64">{formatNom(acte?.mere_nom)}</Dotted> 
                <span className="shrink-0">né (e) à</span>
                <Dotted className="flex-1">{acte?.mere_lieu_naissance?.toUpperCase() || ''}</Dotted>
              </div>

              <div className="flex flex-wrap items-end w-full mt-1">
                <span className="shrink-0">Le</span>
                <Dotted className="w-32">{formatDate(acte?.mere_date_naissance)}</Dotted>
                <span className="shrink-0">nationalité</span>
                <Dotted className="w-24">{acte?.mere_nationalite || ''}</Dotted>
                <span className="shrink-0">profession</span>
                <Dotted className="flex-1">{acte?.mere_profession || ''}</Dotted>
              </div>

              <div className="flex flex-wrap items-end w-full">
                <span className="shrink-0">résidents à</span>
                <Dotted className="flex-1">{acte?.mere_residence?.toUpperCase() || ''}</Dotted>
                <span className="shrink-0">conjoints.</span>
              </div>

              <div className="mt-3 space-y-1 w-full text-[13px] leading-[1.25]">
                <div className="w-full">
                  <span>Lecture de l'acte a été faite ou connaissance de l'acte a été donnée ou</span>
                </div>
                <div className="flex items-end w-full">
                  <span className="shrink-0">traduction de l'acte a été faite en</span>
                  <Dotted className="flex-1">{acte?.lecture_langue || ''}</Dotted>
                  <span className="shrink-0">, langue que nous</span>
                </div>
                <div className="flex items-end w-full">
                  <span className="shrink-0">connaissons ou par</span>
                  <Dotted className="flex-1">{formatNom(acte?.lecture_interprete)}</Dotted>
                  <span className="shrink-0">interprète ayant prêté serment</span>
                </div>
              </div>

              <div className="mt-0 w-full">
                <p>En foi de quoi, avons dressé le présent acte.</p>
              </div>

              {/* ===== ZONE FINALE : Signatures et QR Code ===== */}
              <div className="mt-1 flex flex-col w-full">
                
                <div className="grid grid-cols-3 items-center w-full mb-2">
                  <div className="flex flex-col items-start pl-4">
                    <p className="font-bold text-[13px]">Le déclarant</p>
                  </div>
                  
                  {/* Bloc QR Code */}
                  <div className="flex flex-col items-center justify-center">
                    <div className="qr-print flex flex-col items-center border-2 border-black rounded p-1 bg-white shrink-0 shadow-sm">
                      <QRCodeImage value={verificationUrl} size={90} />
                    </div>
                    {/* Le texte juste en dessous du QR */}
                    <div className="text-center text-[10px] text-gray-800 italic mt-1 leading-tight">
                      <p>(*) Préciser le nom et qualité</p>
                      <p>(**) Officier les mentions inutiles</p>
                    </div>
                  </div>

                  <div className="flex flex-col items-end pr-4">
                    <p className="font-bold text-[13px]">L'Officier de l'État civil</p>
                  </div>
                </div>

              </div>

            </div>
          </div>
        </div>
      </div>
    </div>
  )
}