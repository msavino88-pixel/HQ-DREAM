import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import Navigation from './components/Navigation';
import DailyView from './components/DailyView';
import ProjectView from './components/ProjectView';
import PersonView from './components/PersonView';
import OrganigrammaView from './components/OrganigrammaView';
import './App.css';

const AppContent: React.FC = () => {
  const { viewMode } = useApp();

  return (
    <div className="app">
      <Navigation />
      <main className="main-content">
        {viewMode === 'daily' && <DailyView />}
        {viewMode === 'project' && <ProjectView />}
        {viewMode === 'person' && <PersonView />}
        {viewMode === 'organigramma' && <OrganigrammaView />}
      </main>
    </div>
  );
};

const App: React.FC = () => {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
};

export default App;
