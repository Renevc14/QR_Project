import { useMemo } from 'react';
import { Guest, DashboardStats } from '@/lib/types';

export function useStats(guests: Guest[]): DashboardStats {
  return useMemo(() => {
    const total = guests.length;
    const checkedIn = guests.filter(g => g.checked_in).length;
    const pending = total - checkedIn;
    const percentage = total > 0 ? Math.round((checkedIn / total) * 100) : 0;

    return {
      total_guests: total,
      checked_in: checkedIn,
      pending,
      percentage,
    };
  }, [guests]);
}
