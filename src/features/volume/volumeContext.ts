import { useOutletContext } from 'react-router-dom';
import type { PropertyDto } from '@/api/types';
import type { VolumeMeterDto, VolumeUtility } from '@/api/volume';

export interface VolumeMeterContext {
  utility: VolumeUtility;
  property: PropertyDto;
  meter: VolumeMeterDto;
}

export const useVolumeMeter = () => useOutletContext<VolumeMeterContext>();
