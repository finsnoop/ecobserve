// Use relative path for production (nginx will proxy), absolute for local dev
const API_URL = import.meta.env.VITE_API_URL || '/api';

export interface PlatformStatistics {
  eventsMeasured: number;
  organisations: number;
  co2MeasuredKg: number;
  countries: number;
  eventsThisMonth: number;
  publicThreshold: number;
  /** Figures are shown publicly only once enough events are measured. */
  meetsPublicThreshold: boolean;
  generatedAt: string;
}

/**
 * Get platform-wide statistics
 */
export async function getPlatformStatistics(): Promise<PlatformStatistics> {
  try {
    const response = await fetch(`${API_URL}/statistics`);

    if (!response.ok) {
      console.warn('Failed to fetch statistics, using defaults');
      return getDefaultStatistics();
    }

    const data = await response.json();

    if (data.success && data.data) {
      return data.data;
    }

    // Return zeros if API fails
    return getDefaultStatistics();
  } catch (error) {
    console.error('Failed to fetch platform statistics:', error);
    return getDefaultStatistics();
  }
}

/**
 * Get default statistics (all zeros for fresh installation)
 */
function getDefaultStatistics(): PlatformStatistics {
  return { eventsMeasured: 0, organisations: 0, co2MeasuredKg: 0, countries: 0, eventsThisMonth: 0, publicThreshold: 25, meetsPublicThreshold: false, generatedAt: new Date().toISOString() };
}

