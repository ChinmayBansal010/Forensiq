import React, { useState } from 'react';
import Navbar from './components/Navbar';
import Home from './components/Home';
import Auth from './components/Auth';
import Dashboard from './components/Dashboard';
import ProcessingView from './components/ProcessingView';
import ProjectViewer from './components/ProjectViewer';

type Page = 'home' | 'auth' | 'dashboard' | 'processing' | 'viewer';

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<Page>('home');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  const navigate = (page: string) => {
    setCurrentPage(page as Page);
  };

  const handleLogin = () => {
    setIsLoggedIn(true);
    setCurrentPage('dashboard');
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setCurrentPage('home');
    setUploadedFile(null);
  };

  const handleUploadStart = (file: File) => {
    setUploadedFile(file);
    setCurrentPage('processing');
  };

  const handleProcessingComplete = () => {
    setCurrentPage('viewer');
  };

  return (
    <div className="bg-[#0f172a] text-white min-h-screen font-sans selection:bg-blue-500/30">
      
      {/* Navigation is always visible except maybe in immersive viewer mode, 
          but for now let's keep it for consistency or hide it in viewer 
      */}
      {currentPage !== 'viewer' && (
        <Navbar 
          isLoggedIn={isLoggedIn} 
          onNavigate={navigate} 
          onLogout={handleLogout}
          currentPage={currentPage}
        />
      )}

      {/* Page Routing */}
      <main>
        {currentPage === 'home' && (
          <Home onGetStarted={() => navigate(isLoggedIn ? 'dashboard' : 'auth')} />
        )}

        {currentPage === 'auth' && (
          <Auth onLogin={handleLogin} />
        )}

        {currentPage === 'dashboard' && (
          <Dashboard 
            onUploadStart={handleUploadStart} 
            onSelectProject={() => setCurrentPage('viewer')}
          />
        )}

        {currentPage === 'processing' && (
          <ProcessingView 
            file={uploadedFile} 
            onComplete={handleProcessingComplete} 
          />
        )}

        {currentPage === 'viewer' && (
          <>
            {/* The Viewer has its own specific UI layout, we might want the navbar or not. 
                The ProjectViewer component handles the full screen experience. 
                We pass a navbar-like internal header or just a back button inside it.
            */}
             <Navbar 
              isLoggedIn={isLoggedIn} 
              onNavigate={navigate} 
              onLogout={handleLogout}
              currentPage={currentPage}
            />
            <ProjectViewer onBack={() => navigate('dashboard')} />
          </>
        )}
      </main>
    </div>
  );
};

export default App;