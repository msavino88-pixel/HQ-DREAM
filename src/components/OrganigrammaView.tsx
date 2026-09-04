import React from 'react';
import { useApp } from '../context/AppContext';

const UNASSIGNED_COLOR = '#b0b0b0';

const OrganigrammaView: React.FC = () => {
  const { tasks, projects, teamMembers } = useApp();

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => t.completed).length;

  const branches = projects.map(project => {
    const projectTasks = tasks.filter(t => t.projectId === project.id);

    const memberNodes = teamMembers
      .map(member => {
        const memberTasks = projectTasks.filter(t => t.assignedTo.includes(member.id));
        return {
          id: member.id,
          name: member.name,
          color: member.color,
          total: memberTasks.length,
          completed: memberTasks.filter(t => t.completed).length,
        };
      })
      .filter(node => node.total > 0)
      .sort((a, b) => b.total - a.total);

    const unassignedTasks = projectTasks.filter(t => t.assignedTo.length === 0);
    if (unassignedTasks.length > 0) {
      memberNodes.push({
        id: `${project.id}-unassigned`,
        name: 'Non assegnato',
        color: UNASSIGNED_COLOR,
        total: unassignedTasks.length,
        completed: unassignedTasks.filter(t => t.completed).length,
      });
    }

    return {
      project,
      total: projectTasks.length,
      completed: projectTasks.filter(t => t.completed).length,
      memberNodes,
    };
  });

  const idleMembers = teamMembers.filter(
    member => !tasks.some(t => t.assignedTo.includes(member.id))
  );

  return (
    <div className="organigramma-view">
      <div className="view-header">
        <h1>Organigramma</h1>
        <span className="task-count">
          {completedTasks}/{totalTasks} attività completate
        </span>
      </div>

      <div className="org-chart-wrapper">
        <ul className="tree">
          <li>
            <div className="org-node org-node-root">
              <div className="org-node-title">HQ Dream</div>
              <div className="org-node-subtitle">
                {projects.length} progetti &middot; {teamMembers.length} persone
              </div>
            </div>

            {branches.length > 0 && (
              <ul>
                {branches.map(({ project, total, completed, memberNodes }) => (
                  <li key={project.id}>
                    <div
                      className="org-node org-node-project"
                      style={{ borderTopColor: project.color }}
                    >
                      <div className="org-node-title">{project.name}</div>
                      <div className="org-node-subtitle">
                        {total === 0 ? 'Nessuna attività' : `${completed}/${total} attività`}
                      </div>
                    </div>

                    {memberNodes.length > 0 && (
                      <ul>
                        {memberNodes.map(node => (
                          <li key={node.id}>
                            <div className="org-node org-node-person">
                              <span
                                className="member-badge"
                                style={{ backgroundColor: node.color }}
                              >
                                {node.name.charAt(0).toUpperCase()}
                              </span>
                              <div className="org-node-person-info">
                                <div className="org-node-title">{node.name}</div>
                                <div className="org-node-subtitle">
                                  {node.completed}/{node.total} attività
                                </div>
                              </div>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </li>
        </ul>
      </div>

      {projects.length === 0 && (
        <div className="empty-state">
          <p>Crea un progetto per iniziare a popolare l'organigramma.</p>
        </div>
      )}

      {idleMembers.length > 0 && (
        <div className="org-idle-members">
          <h3>Persone senza attività assegnate</h3>
          <div className="org-idle-members-list">
            {idleMembers.map(member => (
              <span key={member.id} className="org-idle-member">
                <span
                  className="member-badge"
                  style={{ backgroundColor: member.color }}
                >
                  {member.name.charAt(0).toUpperCase()}
                </span>
                {member.name}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default OrganigrammaView;
