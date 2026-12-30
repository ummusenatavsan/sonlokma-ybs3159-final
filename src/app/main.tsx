import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import '@fontsource-variable/baloo-2'
import '@fontsource-variable/nunito-sans'
import '../styles/tokens.css'
import '../styles/app.css'
import { AppShell } from '../layouts/AppShell'
import { NotFoundPage } from './NotFoundPage'
import { modules } from './modules'
import { DemoSession, RequireSession } from '../auth/DemoSession'
import { LoginPage } from '../auth/LoginPage'

const DesignPreview = import.meta.env.DEV
  ? lazy(() => import('./DesignPreview').then(({ DesignPreview }) => ({ default: DesignPreview })))
  : null

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <DemoSession>
      <Routes>
        <Route path="/giris" element={<LoginPage />} />
        <Route element={<RequireSession />}>
        {DesignPreview && <Route path="/_tasarim" element={<Suspense fallback={null}><DesignPreview /></Suspense>} />}
        <Route element={<AppShell />}>
          {modules.map(({ path, Page }) => <Route key={path} path={path} element={<Suspense fallback={<p role="status">Modül yükleniyor…</p>}><Page /></Suspense>} />)}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        </Route>
      </Routes>
      </DemoSession>
    </BrowserRouter>
  </StrictMode>,
)
