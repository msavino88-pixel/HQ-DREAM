import React, { useState } from 'react';
import { Task } from '../types';
import { useApp } from '../context/AppContext';
import { format } from 'date-fns';

interface TaskDetailsProps {
  task: Task;
  onClose: () => void;
}

const TaskDetails: React.FC<TaskDetailsProps> = ({ task, onClose }) => {
  const {
    updateTask,
    deleteTask,
    addNoteToTask,
    teamMembers,
    projects
  } = useApp();

  const [noteText, setNoteText] = useState('');
  const [editingTitle, setEditingTitle] = useState(false);
  const [title, setTitle] = useState(task.title);

  const project = projects.find(p => p.id === task.projectId);

  const handleAddNote = () => {
    if (noteText.trim()) {
      addNoteToTask(task.id, noteText.trim(), teamMembers[0].id);
      setNoteText('');
    }
  };

  const handleUpdateTitle = () => {
    if (title.trim() && title !== task.title) {
      updateTask(task.id, { title: title.trim() });
    }
    setEditingTitle(false);
  };

  const handleToggleAssignee = (memberId: string) => {
    const newAssignedTo = task.assignedTo.includes(memberId)
      ? task.assignedTo.filter(id => id !== memberId)
      : [...task.assignedTo, memberId];

    updateTask(task.id, { assignedTo: newAssignedTo });
  };

  const handleChangeProject = (projectId: string) => {
    updateTask(task.id, { projectId });
  };

  const handleDelete = () => {
    if (confirm('Are you sure you want to delete this task?')) {
      deleteTask(task.id);
      onClose();
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          {editingTitle ? (
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onBlur={handleUpdateTitle}
              onKeyPress={(e) => e.key === 'Enter' && handleUpdateTitle()}
              autoFocus
              className="task-title-edit"
            />
          ) : (
            <h2 onClick={() => setEditingTitle(true)}>{task.title}</h2>
          )}
          <button className="close-button" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          <div className="task-meta">
            <div className="meta-item">
              <strong>Date:</strong> {format(new Date(task.date + 'T00:00:00'), 'MMMM dd, yyyy')}
            </div>
            <div className="meta-item">
              <strong>Status:</strong> {task.completed ? 'Completed' : 'Pending'}
            </div>
          </div>

          <div className="task-section">
            <h3>Project</h3>
            <select
              value={task.projectId}
              onChange={(e) => handleChangeProject(e.target.value)}
              className="project-select"
            >
              {projects.map(proj => (
                <option key={proj.id} value={proj.id}>
                  {proj.name}
                </option>
              ))}
            </select>
          </div>

          <div className="task-section">
            <h3>Assigned To</h3>
            <div className="assignee-list">
              {teamMembers.map(member => (
                <label key={member.id} className="assignee-item">
                  <input
                    type="checkbox"
                    checked={task.assignedTo.includes(member.id)}
                    onChange={() => handleToggleAssignee(member.id)}
                  />
                  <span
                    className="member-badge"
                    style={{ backgroundColor: member.color }}
                  >
                    {member.name.charAt(0).toUpperCase()}
                  </span>
                  <span>{member.name}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="task-section">
            <h3>Notes & Updates</h3>
            <div className="notes-list">
              {task.notes.map(note => {
                const author = teamMembers.find(m => m.id === note.author);
                return (
                  <div key={note.id} className="note-item">
                    <div className="note-header">
                      <span className="note-author">{author?.name || 'Unknown'}</span>
                      <span className="note-time">
                        {format(new Date(note.timestamp), 'MMM dd, yyyy h:mm a')}
                      </span>
                    </div>
                    <div className="note-text">{note.text}</div>
                  </div>
                );
              })}
            </div>
            <div className="note-input">
              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add a note or update..."
                className="note-textarea"
              />
              <button onClick={handleAddNote} className="add-note-button">
                Add Note
              </button>
            </div>
          </div>

          <div className="task-actions">
            <button onClick={handleDelete} className="delete-button">
              Delete Task
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TaskDetails;
