import React from 'react';
import { useApp } from '../context/AppContext';
import { ViewMode } from '../types';

const Navigation: React.FC = () => {
  const { viewMode, setViewMode } = useApp();

  const navItems: { mode: ViewMode; label: string }[] = [
    { mode: 'daily', label: 'Daily' },
    { mode: 'project', label: 'Projects' },
    { mode: 'person', label: 'People' },
    { mode: 'organigramma', label: 'Organigramma' },
  ];

  return (
    <nav className="navigation">
      <div className="nav-brand">
        <h1>HQ Dream</h1>
      </div>
      <div className="nav-items">
        {navItems.map(item => (
          <button
            key={item.mode}
            className={`nav-item ${viewMode === item.mode ? 'active' : ''}`}
            onClick={() => setViewMode(item.mode)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </nav>
  );
};

export default Navigation;
