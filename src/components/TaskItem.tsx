import React, { useState } from 'react';
import { Task } from '../types';
import { useApp } from '../context/AppContext';
import TaskDetails from './TaskDetails';

interface TaskItemProps {
  task: Task;
}

const TaskItem: React.FC<TaskItemProps> = ({ task }) => {
  const { toggleTask, teamMembers, projects } = useApp();
  const [showDetails, setShowDetails] = useState(false);

  const assignedMembers = teamMembers.filter(member =>
    task.assignedTo.includes(member.id)
  );

  const project = projects.find(p => p.id === task.projectId);

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleTask(task.id);
  };

  return (
    <>
      <div
        className={`task-item ${task.completed ? 'completed' : ''}`}
        onClick={() => setShowDetails(true)}
      >
        <label className="checkbox-container" onClick={handleToggle}>
          <input
            type="checkbox"
            checked={task.completed}
            onChange={() => {}}
            onClick={(e) => e.stopPropagation()}
          />
          <span className="checkmark"></span>
        </label>
        <span className="task-title">{task.title}</span>
        {assignedMembers.length > 0 && (
          <div className="assigned-members">
            {assignedMembers.map(member => (
              <span
                key={member.id}
                className="member-badge"
                style={{ backgroundColor: member.color }}
                title={member.name}
              >
                {member.name.charAt(0).toUpperCase()}
              </span>
            ))}
          </div>
        )}
        {task.notes.length > 0 && (
          <span className="note-indicator" title={`${task.notes.length} notes`}>
            💬 {task.notes.length}
          </span>
        )}
      </div>

      {showDetails && (
        <TaskDetails task={task} onClose={() => setShowDetails(false)} />
      )}
    </>
  );
};

export default TaskItem;
