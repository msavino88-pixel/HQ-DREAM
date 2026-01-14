# HQ Dream - Minimalist Project Management App

A clean, minimalist project management application that resembles a simple to-do list but packs powerful team collaboration features.

## Features

### 📅 Daily View
- View tasks organized by day of the week
- See tasks for the entire week at a glance
- Add new tasks quickly with a simple input field
- Check off completed tasks with satisfying visual feedback

### 👥 Team Collaboration
- Assign tasks to one or more team members
- Each member has a unique color for easy identification
- View all tasks assigned to a specific person
- Track who's responsible for what

### 📝 Notes & Updates
- Add notes and updates to any task
- See the full history of task discussions
- Know who added each note and when
- Keep all task-related communication in one place

### 📊 Multiple Views
- **Daily View**: Focus on what needs to be done each day
- **Project View**: See all tasks grouped by project
- **People View**: See all tasks grouped by team member

### 🎨 Minimalist Design
- Clean, distraction-free interface
- Inspired by modern iOS design principles
- Responsive layout that works on all devices
- Smooth animations and transitions

### 💾 Data Persistence
- All data is saved automatically in your browser's local storage
- No backend required - works completely offline
- Data persists between sessions

## Getting Started

### Prerequisites
- Node.js 16+ installed on your system
- npm or yarn package manager

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd HQ-DREAM
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

4. Open your browser and navigate to `http://localhost:5173`

### Building for Production

To create a production build:
```bash
npm run build
```

The built files will be in the `dist` directory.

To preview the production build:
```bash
npm run preview
```

## Usage

### Creating Tasks
1. Navigate to the Daily view
2. Click on a day to select it
3. Type your task in the "Add a new task..." field
4. Press Enter to create the task

### Managing Tasks
- Click the checkbox to mark a task as complete/incomplete
- Click on a task to open the details panel
- In the details panel, you can:
  - Edit the task title
  - Change the project
  - Assign/unassign team members
  - Add notes and updates
  - Delete the task

### Adding Team Members
Currently, team members need to be added programmatically. Future versions will include a UI for managing team members.

### Creating Projects
Projects can be managed in the code. Future versions will include a UI for project management.

## Technology Stack

- **React 18** - UI library
- **TypeScript** - Type safety
- **Vite** - Fast build tool and dev server
- **date-fns** - Date manipulation
- **CSS3** - Styling with custom properties

## Project Structure

```
HQ-DREAM/
├── src/
│   ├── components/         # React components
│   │   ├── DailyView.tsx
│   │   ├── ProjectView.tsx
│   │   ├── PersonView.tsx
│   │   ├── TaskItem.tsx
│   │   ├── TaskDetails.tsx
│   │   ├── TaskInput.tsx
│   │   └── Navigation.tsx
│   ├── context/           # React context for state management
│   │   └── AppContext.tsx
│   ├── types/             # TypeScript type definitions
│   │   └── index.ts
│   ├── App.tsx            # Main app component
│   ├── App.css            # App styles
│   ├── main.tsx           # Entry point
│   └── index.css          # Global styles
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Future Enhancements

- UI for adding/editing team members
- UI for creating/managing projects
- Due dates and reminders
- Task priorities
- Task dependencies
- File attachments
- Dark mode
- Export/import functionality
- Calendar integration
- Mobile app (React Native)

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

MIT License - feel free to use this project for any purpose.

## Acknowledgments

- Design inspired by modern iOS to-do apps
- Built with love for simplicity and productivity
