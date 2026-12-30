import { useEffect, useState } from 'react'
import { sourceMode } from '../../auth/sourceMode'

export function useDemoQuery<T>(url: string | null, refreshMs?:number) {
  const [result, setResult] = useState<{ url: string; data?: T; error?: string }>()
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (!url) return
    const controller = new AbortController()
    let inFlight=false
    const load=()=>{
      if(inFlight)return
      inFlight=true
      void fetch(url, { cache: 'no-store', signal: controller.signal }).then(async response => {
        if (response.status === 401) throw new Error('Oturum sona erdi. Yeniden giriş yapın.')
        if (!response.headers.get('Content-Type')?.includes('application/json')) {
          throw new Error(sourceMode === 'demo'
            ? 'Demo API yanıt vermiyor. npm run dev:demo ile açılan adresi kullanın.'
            : 'CRM API beklenen yanıtı vermedi. Sunucu bağlantısını kontrol edin.')
        }
        const data = await response.json()
        if (!response.ok) throw new Error(data.error ?? 'Veri alınamadı.')
        if (!controller.signal.aborted) setResult({ url, data })
      }).catch(error => {
        if (!controller.signal.aborted) setResult({ url, error: error.message })
      }).finally(()=>{inFlight=false})
    }
    load()
    const refresh=()=>{if(document.visibilityState==='visible')load()}
    const timer=refreshMs?window.setInterval(refresh,refreshMs):undefined
    if(refreshMs)document.addEventListener('visibilitychange',refresh)
    return () => {
      controller.abort()
      if(timer!==undefined)window.clearInterval(timer)
      if(refreshMs)document.removeEventListener('visibilitychange',refresh)
    }
  }, [url, revision,refreshMs])
  return { result: url && result?.url === url ? result : undefined, retry: () => { setResult(undefined); setRevision(value => value + 1) } }
}

export const useStudentsQuery = useDemoQuery
