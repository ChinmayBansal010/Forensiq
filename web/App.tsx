import React from "react";
import {
  Routes,
  Route,
  Navigate,
  useParams,
  useNavigate,
} from "react-router-dom";

import Navbar from "./components/Navbar";
import Home from "./components/Home";
import Auth from "./components/Auth";
import Dashboard from "./components/Dashboard";
import ProcessingView from "./components/ProcessingView";
import ProjectViewer from "./components/ProjectViewer";

import { auth } from "./firebase";
import { useAuthState } from "react-firebase-hooks/auth";

/* ---------------------------------------
   Route Guards
--------------------------------------- */

const ProtectedRoute = ({ children }: { children: React.ReactElement }) => {
  const [user, loading] = useAuthState(auth);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center text-white">
        Checking authentication…
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;

  return children;
};

const PublicOnlyRoute = ({ children }: { children: React.ReactElement }) => {
  const [user, loading] = useAuthState(auth);

  if (loading) return null;
  if (user) return <Navigate to="/dashboard" replace />;

  return children;
};

/* ---------------------------------------
   Wrapper Pages (params → props)
--------------------------------------- */

const ProcessingPage = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();

  if (!jobId) return <Navigate to="/dashboard" replace />;

  return (
    <ProcessingView
      jobId={jobId}
      onComplete={() => navigate(`/viewer/${jobId}`)}
    />
  );
};

const ViewerPage = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();

  if (!jobId) return <Navigate to="/dashboard" replace />;

  return (
    <ProjectViewer
      jobId={jobId}
      onBack={() => navigate("/dashboard")}
    />
  );
};

/* ---------------------------------------
   App
--------------------------------------- */

const App: React.FC = () => {
  const [user] = useAuthState(auth);
  const navigate = useNavigate();

  return (
    <div className="bg-[#0f172a] text-white min-h-screen font-sans selection:bg-blue-500/30">

      {/* Navbar hidden only in immersive viewer */}
      <Routes>
        <Route path="/viewer/:jobId" element={null} />
        <Route
          path="*"
          element={
            <Navbar
              isLoggedIn={!!user}
              onLogout={() => auth.signOut()}
            />
          }
        />
      </Routes>

      <main>
        <Routes>

          {/* HOME */}
          <Route
            path="/"
            element={
              <PublicOnlyRoute>
                <Home onGetStarted={() => navigate("/auth?mode=login")} />
              </PublicOnlyRoute>
            }
          />

          {/* AUTH */}
          <Route
            path="/auth"
            element={
              <PublicOnlyRoute>
                <Auth />
              </PublicOnlyRoute>
            }
          />

          {/* DASHBOARD */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          {/* PROCESSING */}
          <Route
            path="/processing/:jobId"
            element={
              <ProtectedRoute>
                <ProcessingPage />
              </ProtectedRoute>
            }
          />

          {/* VIEWER */}
          <Route
            path="/viewer/:jobId"
            element={
              <ProtectedRoute>
                <ViewerPage />
              </ProtectedRoute>
            }
          />

          {/* FALLBACK */}
          <Route path="*" element={<Navigate to="/" replace />} />

        </Routes>
      </main>
    </div>
  );
};

export default App;
