export type Priority = 'low' | 'normal' | 'high';
export type Recurrence = 'none' | 'yearly';

export interface Reminder {
  id: string;
  title: string;
  description: string | null;
  target_at: number | null;
  notified: boolean;
  recurrence: Recurrence;
  priority: Priority;
  sort_order: number | null;
  created_at: string;
}

export interface VocabularyEntry {
  id: string;
  phrase: string;
  meaning: string;
  notes: string | null;
  created_at: string;
}

export interface WeeklyReview {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
}

export interface CredentialEntry {
  id: string;
  service_name: string;
  username: string | null;
  encrypted_password: string;
  iv: string;
  salt: string;
  notes: string | null;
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
  notes: string | null;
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
  amount: number | null;
  duration_value: number | null;
  duration_unit: 'months' | 'years' | null;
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

export type TabId = 'tasks' | 'goals' | 'analyze' | 'posts' | 'debts' | 'backup' | 'vocab' | 'review' | 'creds';

export const TAB_DEFS: { id: TabId; label: string }[] = [
  { id: 'tasks', label: 'Tasks' },
  { id: 'goals', label: 'Goals' },
  { id: 'analyze', label: 'Computer Analyze' },
  { id: 'posts', label: 'My Posts' },
  { id: 'debts', label: 'My Debts' },
  { id: 'backup', label: 'Backup' },
  { id: 'vocab', label: 'Vocabulary' },
  { id: 'review', label: 'Weekly Review' },
  { id: 'creds', label: 'Credentials' },
];
