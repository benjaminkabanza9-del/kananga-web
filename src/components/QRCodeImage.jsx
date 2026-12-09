import { useRef, useEffect, useState } from 'react'
import { QRCodeCanvas } from 'qrcode.react'

export default function QRCodeImage({ value, size = 90 }) {
  const canvasRef = useRef(null)
  const [dataUrl, setDataUrl] = useState(null)

  useEffect(() => {
    const timer = setTimeout(() => {
      if (canvasRef.current) {
        try {
          setDataUrl(canvasRef.current.toDataURL('image/png'))
        } catch (e) {
          console.error('Erreur conversion QR:', e)
        }
      }
    }, 150)
    return () => clearTimeout(timer)
  }, [value, size])

  return (
    <div style={{ width: size, height: size, position: 'relative' }}>
      <div style={{ display: dataUrl ? 'none' : 'block' }}>
        <QRCodeCanvas
          ref={canvasRef}
          value={value}
          size={size}
          level="H"
          bgColor="#ffffff"
          fgColor="#000000"
          includeMargin={false}
        />
      </div>
      {dataUrl && (
        <img
          src={dataUrl}
          alt="QR Code de vérification"
          width={size}
          height={size}
          style={{ display: 'block', width: size, height: size }}
        />
      )}
    </div>
  )
}