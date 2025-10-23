// Tipos compartidos entre frontend y backend

export interface Event {
  id: string;
  name: string;
  description?: string;
  event_date: string;
  location?: string;
  created_at: string;
  updated_at: string;
}

export interface Guest {
  id: string;
  event_id: string;
  name: string;
  email: string;
  qr_code: string;
  checked_in: boolean;
  checked_in_at?: string;
  smartsheet_row_id?: string;
  synced_at?: string;
  created_at: string;
  updated_at: string;
}

export interface SmartsheetSyncLog {
  id: string;
  event_id: string;
  sync_type: 'pull' | 'push';
  status: 'success' | 'error';
  records_affected: number;
  error_message?: string;
  created_at: string;
}

export interface CheckInRequest {
  qr_code: string;
  event_id?: string;
}

export interface CheckInResponse {
  success: boolean;
  guest?: Guest;
  message: string;
}

export interface SyncResponse {
  success: boolean;
  pulled: number;
  pushed: number;
  errors: string[];
}

export interface DashboardStats {
  total_guests: number;
  checked_in: number;
  pending: number;
  percentage: number;
}
