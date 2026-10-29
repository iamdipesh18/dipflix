import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/App'
import { config } from '@/config'
import '@/styles/globals.css'

async function enableMocks() {
  if (!config.useMocks) return
  try {
    const { worker } = await import('@/test/mocks/browser')
    await worker.start({ onUnhandledRequest: 'bypass', quiet: true })
  } catch (err) {
    console.error('[mocks] could not start the demo data worker', err)
  }
}

enableMocks().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
