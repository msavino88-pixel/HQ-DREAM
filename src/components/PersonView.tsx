import React from 'react';
import { useApp } from '../context/AppContext';
import TaskItem from './TaskItem';

const PersonView: React.FC = () => {
  const { tasks, teamMembers, selectedPersonId, setSelectedPersonId } = useApp();

  const filteredTasks = selectedPersonId
    ? tasks.filter(task => task.assignedTo.includes(selectedPersonId))
    : tasks;

  const groupedTasks = teamMembers.map(member => ({
    member,
    tasks: filteredTasks.filter(task => task.assignedTo.includes(member.id))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()),
  }));

  return (
    <div className="person-view">
      <div className="view-header">
        <h1>People</h1>
        <select
          value={selectedPersonId || ''}
          onChange={(e) => setSelectedPersonId(e.target.value || null)}
          className="filter-select"
        >
          <option value="">All People</option>
          {teamMembers.map(member => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </select>
      </div>

      <div className="people-list">
        {groupedTasks.map(({ member, tasks: memberTasks }) => (
          memberTasks.length > 0 && (
            <div key={member.id} className="person-section">
              <div className="person-header">
                <span
                  className="member-badge large"
                  style={{ backgroundColor: member.color }}
                >
                  {member.name.charAt(0).toUpperCase()}
                </span>
                <div className="person-info">
                  <h2>{member.name}</h2>
                  <span className="person-email">{member.email}</span>
                </div>
                <span className="task-count">{memberTasks.length} tasks</span>
              </div>
              <div className="task-list">
                {memberTasks.map(task => (
                  <TaskItem key={task.id} task={task} />
                ))}
              </div>
            </div>
          )
        ))}
      </div>

      {filteredTasks.length === 0 && (
        <div className="empty-state">
          <p>No tasks assigned to this person.</p>
        </div>
      )}
    </div>
  );
};

export default PersonView;
