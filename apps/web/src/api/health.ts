import type { HealthResponseDto } from '@happy-valley/shared';

export async function fetchApiHealth(): Promise<HealthResponseDto> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new Error(`API health returned ${res.status}`);
  }
  return res.json() as Promise<HealthResponseDto>;
}
