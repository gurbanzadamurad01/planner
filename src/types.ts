export type Priority = 'low' | 'normal' | 'high';
export type Recurrence = 'none' | 'yearly';

export interface Reminder {
  id: string;
  title: string;
  description: string | null;
  target_at: number;
  notified: boolean;
  recurrence: Recurrence;
  priority: Priority;
  created_at: string;
}

export interface Task {
  id: string;
  section: string;
  label: string;
  description: string | null;
  created_at: string;
}

export interface Goal {
  id: string;
  title: string;
  header: string | null;
  created_at: string;
}

export interface ComputerEntry {
  id: string;
  serial_number: string;
  cpu: string | null;
  battery: string | null;
  ssd: string | null;
  created_at: string;
}

export interface Post {
  id: string;
  title: string;
  platform: string | null;
  section: string | null;
  post_date: string | null;
  start_date: string | null;
  end_date: string | null;
  notes: string | null;
  created_at: string;
}

export interface Debt {
  id: string;
  title: string;
  done: boolean;
  created_at: string;
}

export interface BackupRecord {
  id: string;
  computer_name: string;
  os: string | null;
  drivers: string | null;
  programs: string | null;
  ipv4: string | null;
  created_at: string;
}

export type TabId = 'tasks' | 'goals' | 'analyze' | 'posts' | 'debts' | 'backup';

export const TAB_DEFS: { id: TabId; label: string }[] = [
  { id: 'tasks', label: 'Tasks' },
  { id: 'goals', label: 'Goals' },
  { id: 'analyze', label: 'Computer Analyze' },
  { id: 'posts', label: 'My Posts' },
  { id: 'debts', label: 'My Debts' },
  { id: 'backup', label: 'Backup' },
];
