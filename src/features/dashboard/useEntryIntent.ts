import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

// Consume a dashboard shortcut once. Refresh and navigation back must not re-open a completed entry.
export function useEntryIntent(key: 'addMeter' | 'addEntry') {
  const location = useLocation();
  const navigate = useNavigate();
  const requested = location.state?.[key] === true;
  useEffect(() => {
    if (requested) void navigate(location.pathname + location.search, { replace: true, state: null });
  }, [requested, navigate, location.pathname, location.search]);
  return requested;
}
