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
import Depth3DPage from "./components/Depth3DPage";
import Chatbot from "./components/Chatbot";
import { AccessDeniedPage, LoadingScreen, NotFoundPage } from "./components/StatusPages";
import PrivacyPolicy from "./components/PrivacyPolicy";
import TermsOfUse from "./components/TermsOfUse";

import { auth } from "./firebase";
import { useAuthState } from "react-firebase-hooks/auth";

/* ---------------------------------------
   Route Guards
--------------------------------------- */

const ProtectedRoute = ({ children }: { children: React.ReactElement }) => {
  const [user, loading] = useAuthState(auth);

  if (loading) return <LoadingScreen message="Checking your session" />;

  if (!user) return <Navigate to="/auth" replace />;

  return children;
};

// Auth page only - redirects logged-in users away from login/signup
const AuthOnlyRoute = ({ children }: { children: React.ReactElement }) => {
  const [user, loading] = useAuthState(auth);

  if (loading) return <LoadingScreen message="Checking your session" />;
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
      onDepthClick={() => navigate(`/depth/${jobId}`)}
    />
  );
};


const DepthPage = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();

  if (!jobId) return <Navigate to="/dashboard" replace />;

  return <Depth3DPage jobId={jobId} onBack={() => navigate(`/viewer/${jobId}`)} />;
};

/* ---------------------------------------
   App
--------------------------------------- */

const App: React.FC = () => {
  const [user] = useAuthState(auth);
  const navigate = useNavigate();

  // Determine if chatbot should be shown
  const showChatbot = true; // Always show chatbot on all pages

  return (
    <div className="bg-[#080f1b] text-white min-h-screen font-sans selection:bg-blue-500/30">

      {/* Navbar hidden only in immersive viewer */}
      <Routes>
        <Route path="/viewer/:jobId" element={null} />
        <Route path="/depth/:jobId" element={null} />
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

          {/* HOME - Accessible to both logged-in and logged-out users */}
          <Route
            path="/"
            element={<Home onGetStarted={() => navigate(user ? "/dashboard" : "/auth?mode=login")} />}
          />

          {/* AUTH - Only accessible when logged out */}
          <Route
            path="/auth"
            element={
              <AuthOnlyRoute>
                <Auth />
              </AuthOnlyRoute>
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

          <Route
            path="/depth/:jobId"
            element={
              <ProtectedRoute>
                <DepthPage />
              </ProtectedRoute>
            }
          />

          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<TermsOfUse />} />

          <Route path="/access-denied" element={<AccessDeniedPage />} />

          <Route path="*" element={<NotFoundPage />} />

        </Routes>
      </main>

      {/* Global Chatbot - Available on all pages */}
      {showChatbot && <Chatbot />}
    </div>
  );
};

export default App;