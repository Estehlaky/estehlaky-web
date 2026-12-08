import { useOutletContext } from 'react-router-dom';
import type { PropertyDto } from '@/api/types';

export interface PropertyContext {
  property: PropertyDto;
}

export const usePropertyContext = () => useOutletContext<PropertyContext>();
