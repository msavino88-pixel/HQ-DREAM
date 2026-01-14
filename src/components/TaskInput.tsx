import React, { useState } from 'react';
import { useApp } from '../context/AppContext';

interface TaskInputProps {
  date: string;
}

const TaskInput: React.FC<TaskInputProps> = ({ date }) => {
  const { addTask, projects, teamMembers } = useApp();
  const [title, setTitle] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim()) {
      addTask({
        title: title.trim(),
        completed: false,
        date,
        projectId: projects[0].id, // Default to first project
        assignedTo: [teamMembers[0].id], // Default to first team member (You)
        notes: [],
      });
      setTitle('');
    }
  };

  return (
    <form className="task-input" onSubmit={handleSubmit}>
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Add a new task..."
        className="task-input-field"
      />
    </form>
  );
};

export default TaskInput;
