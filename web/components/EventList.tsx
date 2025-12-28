import React from 'react';
import { TimelineEvent } from '../types';
import { Clock } from 'lucide-react';

interface EventListProps {
  events: TimelineEvent[];
  currentFrame: number;
  onEventClick: (time: number, trajectoryId: string) => void;
}

const EventList: React.FC<EventListProps> = ({ events, currentFrame, onEventClick }) => {
  return (
    <div className="absolute top-0 right-0 h-full w-80 bg-slate-900/90 border-l border-slate-700 backdrop-blur-sm flex flex-col z-10">
      <div className="p-4 border-b border-slate-700 bg-slate-900">
        <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          <Clock size={16} />
          Timeline Events
        </h2>
      </div>
      
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {events.map((event, index) => {
          // Highlight if event is happening near current frame (e.g., within 5 frames past)
          const isRecent = currentFrame >= event.time && currentFrame < event.time + 10;
          const isFuture = currentFrame < event.time;

          return (
            <div 
              key={`${event.time}-${event.trajectory}-${index}`}
              onClick={() => onEventClick(event.time, event.trajectory)}
              className={`
                p-3 rounded text-sm cursor-pointer border transition-all
                ${isRecent 
                  ? 'bg-blue-900/40 border-blue-500/50 text-white shadow-lg shadow-blue-900/20' 
                  : 'bg-slate-800/50 border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }
                ${isFuture ? 'opacity-50' : 'opacity-100'}
              `}
            >
              <div className="flex justify-between items-baseline mb-1">
                <span className="font-mono text-xs font-bold text-slate-500">
                  FR {event.time}
                </span>
                <span className={`text-xs px-1.5 rounded-full uppercase
                  ${event.type === 'enter' ? 'bg-green-900 text-green-300' : ''}
                  ${event.type === 'exit' ? 'bg-red-900 text-red-300' : ''}
                  ${event.type === 'move' ? 'bg-indigo-900 text-indigo-300' : ''}
                `}>
                  {event.type}
                </span>
              </div>
              <p className="text-xs truncate">
                <span className="font-semibold">{event.trajectory}</span> 
                {event.class && ` (${event.class})`}
                {event.distance && ` moved ${event.distance.toFixed(2)}m`}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default EventList;