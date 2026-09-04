export interface TeamMember {
  id: string;
  name: string;
  email: string;
  color: string; // For visual identification
}

export interface Project {
  id: string;
  name: string;
  color: string;
}

export interface Note {
  id: string;
  text: string;
  author: string; // TeamMember id
  timestamp: number;
}

export interface Task {
  id: string;
  title: string;
  completed: boolean;
  date: string; // ISO date string (YYYY-MM-DD)
  projectId: string;
  assignedTo: string[]; // Array of TeamMember ids
  notes: Note[];
  createdAt: number;
  updatedAt: number;
}

export type ViewMode = 'daily' | 'project' | 'person' | 'organigramma';
