// client/src/App.jsx
import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import AuthPage from './pages/AuthPage';
import NotFound from './pages/NotFound';
import Projects from './pages/Projects';

// Downloaded only when the user first visits these pages (code splitting)
const ProjectDetail = lazy(() => import('./pages/ProjectDetail'));
const Users = lazy(() => import('./pages/Users'));

export default function App() {
  return (
    <Suspense fallback={<p className="center">Loading...</p>}>
      <Routes>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />

        {/* Everything inside needs a login */}
        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
            <Route index element={<Projects />} />
            <Route path="projects/:id" element={<ProjectDetail />} />

            {/* Admin only */}
            <Route element={<ProtectedRoute roles={['admin']} />}>
              <Route path="users" element={<Users />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}