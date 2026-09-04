'use client';

import { ActivityLogProps } from '@/types/activity';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui';

export const ActivityLog = ({ events }: ActivityLogProps) => {
  return (
    <Card>
      <CardHeader>
        <CardTitle>ACTIVITY LOG</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div
          className="min-h-[160px] max-h-[240px] overflow-y-auto font-mono text-[12px] text-[var(--text-secondary)] bg-[var(--input-bg)] rounded-[var(--radius-input)]"
          role="log"
          aria-live="polite"
          aria-label="Activity log"
        >
          {events.length === 0 ? (
            <div className="p-4 text-center text-[var(--text-muted)]">
              No activity yet. Run a demo flow to see events here.
            </div>
          ) : (
            <div className="p-3 space-y-1">
              {events.map((event, index) => (
                <div key={index} className="flex gap-2 whitespace-nowrap">
                  <span className="text-[var(--text-muted)] flex-shrink-0">
                    {event.timestamp}
                  </span>
                  <span className="text-[var(--text-primary)]">{event.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};