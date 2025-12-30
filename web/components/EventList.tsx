import React from "react";
import { Clock } from "lucide-react";
import { TimelineEvent } from "../types";

interface EventListProps {
  events: TimelineEvent[];
  currentFrame: number;
  onEventClick: (time: number, trajectoryId: string) => void;
}

const HIGHLIGHT_WINDOW = 10; // frames

const EventList: React.FC<EventListProps> = ({
  events,
  currentFrame,
  onEventClick,
}) => {
  return (
    <div className="absolute top-0 right-0 h-full w-80 bg-slate-900/90 border-l border-slate-700 backdrop-blur-sm flex flex-col z-10">
      {/* Header */}
      <div className="p-4 border-b border-slate-700 bg-slate-900">
        <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
          <Clock size={16} />
          Timeline Events
        </h2>
      </div>

      {/* Event List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {events.length === 0 && (
          <p className="text-xs text-slate-500 text-center mt-4">
            No events detected
          </p>
        )}

        {events.map((event) => {
          const isActive =
            currentFrame >= event.time &&
            currentFrame < event.time + HIGHLIGHT_WINDOW;

          const isFuture = currentFrame < event.time;

          const badgeStyle =
            event.type === "enter"
              ? "bg-green-900 text-green-300"
              : event.type === "exit"
              ? "bg-red-900 text-red-300"
              : "bg-indigo-900 text-indigo-300";

          return (
            <div
              key={`${event.trajectory}-${event.type}-${event.time}`}
              onClick={() => onEventClick(event.time, event.trajectory)}
              className={`
                p-3 rounded text-sm cursor-pointer border transition-all
                ${
                  isActive
                    ? "bg-blue-900/40 border-blue-500/50 text-white shadow-lg shadow-blue-900/20"
                    : "bg-slate-800/50 border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                }
                ${isFuture ? "opacity-50" : "opacity-100"}
              `}
            >
              {/* Header Row */}
              <div className="flex justify-between items-baseline mb-1">
                <span className="font-mono text-xs font-bold text-slate-500">
                  FRAME {event.time}
                </span>

                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wide ${badgeStyle}`}
                >
                  {event.type}
                </span>
              </div>

              {/* Description */}
              <p className="text-xs leading-snug">
                <span className="font-semibold">{event.trajectory}</span>

                {event.type === "enter" && event.class && (
                  <> entered as <span className="italic">{event.class}</span></>
                )}

                {event.type === "move" && event.distance !== undefined && (
                  <> moved {event.distance.toFixed(2)} m</>
                )}

                {event.type === "exit" && event.class && (
                  <> exited ({event.class})</>
                )}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default EventList;
