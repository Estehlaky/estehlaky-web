import type { VolumeUtility } from '@/api/volume';

const root = ['volume'] as const;
export const volumeKeys = {
  root,
  list: (utility: VolumeUtility, propertyId: string) => [...root, utility, 'property', propertyId] as const,
  meter: (utility: VolumeUtility, meterId: string) => [...root, utility, 'meter', meterId] as const,
  analyticsRoot: (utility: VolumeUtility) => [...root, utility, 'analytics'] as const,
  analytics: (utility: VolumeUtility, meterId: string) => [...volumeKeys.analyticsRoot(utility), meterId] as const,
};
