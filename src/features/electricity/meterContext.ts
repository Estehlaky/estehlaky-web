import { useOutletContext } from 'react-router-dom';
import type { MeterDto, PropertyDto } from '@/api/types';

export interface MeterContext {
  property: PropertyDto;
  meter: MeterDto;
}

export const useMeterContext = () => useOutletContext<MeterContext>();
