import React from 'react';
import { useApp } from '../context/AppContext';
import TaskItem from './TaskItem';

const ProjectView: React.FC = () => {
  const { tasks, projects, selectedProjectId, setSelectedProjectId } = useApp();

  const filteredTasks = selectedProjectId
    ? tasks.filter(task => task.projectId === selectedProjectId)
    : tasks;

  const groupedTasks = projects.map(project => ({
    project,
    tasks: filteredTasks.filter(task => task.projectId === project.id)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()),
  }));

  return (
    <div className="project-view">
      <div className="view-header">
        <h1>Projects</h1>
        <select
          value={selectedProjectId || ''}
          onChange={(e) => setSelectedProjectId(e.target.value || null)}
          className="filter-select"
        >
          <option value="">All Projects</option>
          {projects.map(project => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
      </div>

      <div className="projects-list">
        {groupedTasks.map(({ project, tasks: projectTasks }) => (
          projectTasks.length > 0 && (
            <div key={project.id} className="project-section">
              <div className="project-header">
                <div
                  className="project-color"
                  style={{ backgroundColor: project.color }}
                />
                <h2>{project.name}</h2>
                <span className="task-count">{projectTasks.length} tasks</span>
              </div>
              <div className="task-list">
                {projectTasks.map(task => (
                  <TaskItem key={task.id} task={task} />
                ))}
              </div>
            </div>
          )
        ))}
      </div>

      {filteredTasks.length === 0 && (
        <div className="empty-state">
          <p>No tasks found for this project.</p>
        </div>
      )}
    </div>
  );
};

export default ProjectView;
