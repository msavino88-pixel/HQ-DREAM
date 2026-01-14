import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Task, Project, TeamMember, ViewMode } from '../types';

interface AppState {
  tasks: Task[];
  projects: Project[];
  teamMembers: TeamMember[];
  viewMode: ViewMode;
  selectedDate: string;
  selectedProjectId: string | null;
  selectedPersonId: string | null;
}

interface AppContextType extends AppState {
  addTask: (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateTask: (taskId: string, updates: Partial<Task>) => void;
  deleteTask: (taskId: string) => void;
  toggleTask: (taskId: string) => void;
  addProject: (project: Omit<Project, 'id'>) => void;
  addTeamMember: (member: Omit<TeamMember, 'id'>) => void;
  setViewMode: (mode: ViewMode) => void;
  setSelectedDate: (date: string) => void;
  setSelectedProjectId: (id: string | null) => void;
  setSelectedPersonId: (id: string | null) => void;
  addNoteToTask: (taskId: string, text: string, authorId: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEY = 'hq-dream-data';

const generateId = () => Math.random().toString(36).substring(2, 11);

const getInitialData = (): AppState => {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch (e) {
      console.error('Failed to parse stored data', e);
    }
  }

  // Default data
  const defaultTeamMember: TeamMember = {
    id: 'tm-1',
    name: 'You',
    email: 'you@example.com',
    color: '#4A90E2'
  };

  const defaultProject: Project = {
    id: 'proj-1',
    name: 'Personal',
    color: '#7B68EE'
  };

  return {
    tasks: [],
    projects: [defaultProject],
    teamMembers: [defaultTeamMember],
    viewMode: 'daily',
    selectedDate: new Date().toISOString().split('T')[0],
    selectedProjectId: null,
    selectedPersonId: null,
  };
};

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(getInitialData);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const addTask = (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = Date.now();
    const newTask: Task = {
      ...task,
      id: generateId(),
      createdAt: now,
      updatedAt: now,
    };
    setState(prev => ({ ...prev, tasks: [...prev.tasks, newTask] }));
  };

  const updateTask = (taskId: string, updates: Partial<Task>) => {
    setState(prev => ({
      ...prev,
      tasks: prev.tasks.map(task =>
        task.id === taskId
          ? { ...task, ...updates, updatedAt: Date.now() }
          : task
      ),
    }));
  };

  const deleteTask = (taskId: string) => {
    setState(prev => ({
      ...prev,
      tasks: prev.tasks.filter(task => task.id !== taskId),
    }));
  };

  const toggleTask = (taskId: string) => {
    setState(prev => ({
      ...prev,
      tasks: prev.tasks.map(task =>
        task.id === taskId
          ? { ...task, completed: !task.completed, updatedAt: Date.now() }
          : task
      ),
    }));
  };

  const addProject = (project: Omit<Project, 'id'>) => {
    const newProject: Project = {
      ...project,
      id: generateId(),
    };
    setState(prev => ({ ...prev, projects: [...prev.projects, newProject] }));
  };

  const addTeamMember = (member: Omit<TeamMember, 'id'>) => {
    const newMember: TeamMember = {
      ...member,
      id: generateId(),
    };
    setState(prev => ({ ...prev, teamMembers: [...prev.teamMembers, newMember] }));
  };

  const setViewMode = (mode: ViewMode) => {
    setState(prev => ({ ...prev, viewMode: mode }));
  };

  const setSelectedDate = (date: string) => {
    setState(prev => ({ ...prev, selectedDate: date }));
  };

  const setSelectedProjectId = (id: string | null) => {
    setState(prev => ({ ...prev, selectedProjectId: id }));
  };

  const setSelectedPersonId = (id: string | null) => {
    setState(prev => ({ ...prev, selectedPersonId: id }));
  };

  const addNoteToTask = (taskId: string, text: string, authorId: string) => {
    const note = {
      id: generateId(),
      text,
      author: authorId,
      timestamp: Date.now(),
    };

    setState(prev => ({
      ...prev,
      tasks: prev.tasks.map(task =>
        task.id === taskId
          ? { ...task, notes: [...task.notes, note], updatedAt: Date.now() }
          : task
      ),
    }));
  };

  return (
    <AppContext.Provider
      value={{
        ...state,
        addTask,
        updateTask,
        deleteTask,
        toggleTask,
        addProject,
        addTeamMember,
        setViewMode,
        setSelectedDate,
        setSelectedProjectId,
        setSelectedPersonId,
        addNoteToTask,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
