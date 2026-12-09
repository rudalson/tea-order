import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import './index.css';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';
import RoomLoading from './components/RoomLoading';
import { initializePwa } from './lib/pwa';

const RoomPage = lazy(() => import('./pages/RoomPage').catch((error: unknown) => {
  console.error(error);
  return { default: () => <RoomLoading failed /> };
}));

initializePwa();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <div className="backdrop" aria-hidden="true" />
      <Suspense fallback={<RoomLoading />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/r/:roomId" element={<RoomPage host={false} />} />
          <Route path="/r/:roomId/host" element={<RoomPage host />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  </StrictMode>,
);
