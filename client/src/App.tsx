import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppProviders } from './app/providers';
import { ScrollToTop } from './app/ScrollToTop';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { RequireRole } from './components/layout/RequireRole';
import { AuthModal } from './components/AuthModal';
import { TrailerModal } from './components/TrailerModal';
import { ToastStack } from './components/ui/ToastStack';
import { Skeleton } from './components/ui/Skeleton';

const HomePage = lazy(() => import('./pages/HomePage').then((module) => ({ default: module.HomePage })));
const CatalogPage = lazy(() => import('./pages/CatalogPage').then((module) => ({ default: module.CatalogPage })));
const GamePage = lazy(() => import('./pages/GamePage').then((module) => ({ default: module.GamePage })));
const TopPage = lazy(() => import('./pages/TopPage').then((module) => ({ default: module.TopPage })));
const ReleasesPage = lazy(() => import('./pages/ReleasesPage').then((module) => ({ default: module.ReleasesPage })));
const CompanyPage = lazy(() => import('./pages/CompanyPage').then((module) => ({ default: module.CompanyPage })));
const AboutPage = lazy(() => import('./pages/AboutPage').then((module) => ({ default: module.AboutPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((module) => ({ default: module.ProfilePage })));
const ModerationPage = lazy(() => import('./pages/ModerationPage').then((module) => ({ default: module.ModerationPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((module) => ({ default: module.AdminPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })));

function RouteFallback() {
  return (
    <div className="container page" aria-busy="true">
      <Skeleton width={320} height={40} />
      <div style={{ height: 24 }} />
      <Skeleton width="100%" height={260} radius={20} />
    </div>
  );
}

export default function App() {
  return (
    <AppProviders>
      <BrowserRouter>
        <ScrollToTop />
        <a className="skip-link" href="#main">Перейти к содержимому</a>

        <div className="app">
          <div className="bg-glow bg-glow--lime" aria-hidden="true" />
          <div className="bg-glow bg-glow--purple" aria-hidden="true" />

          <Header />

          <main id="main" className="app-main">
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/catalog" element={<CatalogPage />} />
                <Route path="/game/:key" element={<GamePage />} />
                <Route path="/top" element={<TopPage />} />
                <Route path="/releases" element={<ReleasesPage />} />
                <Route path="/developer/:id" element={<CompanyPage kind="developers" />} />
                <Route path="/publisher/:id" element={<CompanyPage kind="publishers" />} />
                <Route path="/about" element={<AboutPage />} />
                <Route
                  path="/profile"
                  element={
                    <RequireRole role="user" title="Профиль">
                      <ProfilePage />
                    </RequireRole>
                  }
                />
                <Route
                  path="/moderation"
                  element={
                    <RequireRole role="moderator" title="Модерация">
                      <ModerationPage />
                    </RequireRole>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <RequireRole role="admin" title="Админка">
                      <AdminPage />
                    </RequireRole>
                  }
                />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </main>

          <Footer />
        </div>

        <AuthModal />
        <TrailerModal />
        <ToastStack />
      </BrowserRouter>
    </AppProviders>
  );
}
