export interface ActivityEvent {
  timestamp: string;
  message: string;
}

export interface ActivityLogProps {
  events: ActivityEvent[];
}