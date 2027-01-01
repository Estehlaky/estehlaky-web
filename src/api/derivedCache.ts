import type { QueryClient } from '@tanstack/react-query';

// A meter entry affects its own advice and both the meter and property budget totals.
// React Query marks inactive reports stale and re-fetches only the visible ones.
export function invalidatePlanning(client: QueryClient, meterId?: string, scopesChanged = false) {
  return client.invalidateQueries({
    predicate: ({ queryKey: [topic, resource] }) =>
      (topic === 'properties' && resource === 'overview') || topic === 'budgets' || (topic === 'advice' && (!meterId || resource === meterId)) ||
      (scopesChanged && topic === 'notice-scopes'),
  });
}
