
import React, { useState, useEffect } from 'react';
import { CalendarEvent, Employee } from '../../types';
import { api } from '../../services/backend';
import { Button } from '../ui/Button';

interface CalendarWidgetProps {
  currentUser: Employee;
  claimId?: string; // If provided, we can pre-fill
  compact?: boolean;
}

export const CalendarWidget: React.FC<CalendarWidgetProps> = ({ currentUser, claimId, compact }) => {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState('');
  const [newEventType, setNewEventType] = useState<CalendarEvent['type']>('Meeting');

  const loadEvents = async () => {
    // If not compact (Manager view), fetch all? For simplicity fetch user's
    // If compact, fetch specific to context if needed, but backend filters by User ID currently
    const data = await api.getEvents(currentUser.id);
    setEvents(data);
  };

  useEffect(() => {
    loadEvents();
  }, [currentUser]);

  const handleAddEvent = async () => {
    if (!newEventTitle || !newEventDate) return;
    await api.createEvent({
      title: newEventTitle,
      date: newEventDate,
      type: newEventType,
      assignedTo: currentUser.id,
      claimId: claimId
    });
    setShowAddForm(false);
    setNewEventTitle('');
    loadEvents();
  };

  const today = new Date();
  const upcomingEvents = events.filter(e => new Date(e.date) >= new Date(today.setHours(0,0,0,0)));

  return (
    <div className={`bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden flex flex-col ${compact ? 'h-full' : ''}`}>
      <div className="p-4 border-b border-slate-200 bg-slate-50 flex justify-between items-center">
        <h3 className="font-bold text-slate-800 flex items-center gap-2">
          📅 {compact ? 'Upcoming' : 'My Calendar'}
        </h3>
        <Button variant="secondary" className="text-xs py-1 px-2" onClick={() => setShowAddForm(!showAddForm)}>
          {showAddForm ? 'Cancel' : '+ Add Event'}
        </Button>
      </div>

      {showAddForm && (
        <div className="p-4 bg-blue-50 border-b border-blue-100 space-y-3 animate-fade-in">
          <input 
            className="w-full text-sm p-2 rounded border border-blue-200"
            placeholder="Event Title"
            value={newEventTitle}
            onChange={e => setNewEventTitle(e.target.value)}
          />
          <div className="flex gap-2">
            <input 
              type="datetime-local"
              className="w-full text-sm p-2 rounded border border-blue-200"
              value={newEventDate}
              onChange={e => setNewEventDate(e.target.value)}
            />
            <select 
              className="text-sm p-2 rounded border border-blue-200"
              value={newEventType}
              onChange={e => setNewEventType(e.target.value as any)}
            >
              <option value="Meeting">Meeting</option>
              <option value="Review">Review</option>
              <option value="Deadline">Deadline</option>
              <option value="Court">Court</option>
            </select>
          </div>
          <Button className="w-full text-xs" onClick={handleAddEvent}>Save Event</Button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {upcomingEvents.length === 0 ? (
          <p className="text-center text-slate-400 text-sm py-4">No upcoming events.</p>
        ) : (
          upcomingEvents.map(evt => (
            <div key={evt.id} className="group flex items-start gap-3 p-3 rounded-xl border border-slate-100 hover:border-blue-200 hover:bg-blue-50/50 transition-colors">
              <div className={`flex flex-col items-center justify-center w-12 h-12 rounded-lg shrink-0 ${
                 evt.type === 'Deadline' ? 'bg-red-100 text-red-700' :
                 evt.type === 'Court' ? 'bg-slate-800 text-white' :
                 evt.type === 'Review' ? 'bg-orange-100 text-orange-700' :
                 'bg-blue-100 text-blue-700'
              }`}>
                <span className="text-xs font-bold uppercase">{new Date(evt.date).getDate()}</span>
                <span className="text-[10px] uppercase">{new Date(evt.date).toLocaleDateString('en-US', {month:'short'})}</span>
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-bold text-slate-900 truncate">{evt.title}</h4>
                <p className="text-xs text-slate-500">
                  {new Date(evt.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} • {evt.type}
                </p>
                {evt.claimId && (
                  <span className="inline-block mt-1 text-[10px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded border border-slate-200">
                    Ref: {evt.claimId}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
