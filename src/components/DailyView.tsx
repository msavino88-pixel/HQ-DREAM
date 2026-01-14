import React, { useState } from 'react';
import { format, addDays, startOfWeek, isSameDay } from 'date-fns';
import { useApp } from '../context/AppContext';
import TaskItem from './TaskItem';
import TaskInput from './TaskInput';

const DailyView: React.FC = () => {
  const { tasks, selectedDate, setSelectedDate } = useApp();
  const [showWeek, setShowWeek] = useState(true);

  const selectedDateObj = new Date(selectedDate + 'T00:00:00');
  const weekStart = startOfWeek(selectedDateObj, { weekStartsOn: 1 }); // Monday

  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const getTasksForDate = (date: Date) => {
    return tasks.filter(task => {
      const taskDate = new Date(task.date + 'T00:00:00');
      return isSameDay(taskDate, date);
    }).sort((a, b) => a.createdAt - b.createdAt);
  };

  return (
    <div className="daily-view">
      {showWeek ? (
        <div className="week-view">
          {weekDays.map(day => {
            const dayTasks = getTasksForDate(day);
            const isSelected = isSameDay(day, selectedDateObj);

            return (
              <div
                key={day.toISOString()}
                className={`day-section ${isSelected ? 'selected' : ''}`}
                onClick={() => setSelectedDate(format(day, 'yyyy-MM-dd'))}
              >
                <div className="day-header">
                  <h2>{format(day, 'EEEE').toUpperCase()}</h2>
                  <div className="day-date">
                    {format(day, 'MMMM, dd yyyy')} — {format(new Date(), 'h:mma')}
                  </div>
                </div>

                <div className="task-list">
                  {dayTasks.map(task => (
                    <TaskItem key={task.id} task={task} />
                  ))}
                </div>

                {isSelected && (
                  <TaskInput date={format(day, 'yyyy-MM-dd')} />
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="single-day-view">
          <div className="day-header">
            <h2>{format(selectedDateObj, 'EEEE').toUpperCase()}</h2>
            <div className="day-date">
              {format(selectedDateObj, 'MMMM, dd yyyy')} — {format(new Date(), 'h:mma')}
            </div>
          </div>

          <div className="task-list">
            {getTasksForDate(selectedDateObj).map(task => (
              <TaskItem key={task.id} task={task} />
            ))}
          </div>

          <TaskInput date={selectedDate} />
        </div>
      )}
    </div>
  );
};

export default DailyView;
