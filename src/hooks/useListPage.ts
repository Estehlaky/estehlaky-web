import { useState } from 'react';

export function useListPage(scope: string) {
  const [current, set] = useState({ scope, page: 1 });
  return {
    page: current.scope === scope ? current.page : 1,
    setPage: (page: number) => set({ scope, page }),
  };
}
