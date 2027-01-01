// Only return literals. URLs can contain IDs, codes and third-party sign-in parameters.
export function pageGroup(path: string) {
  const [, screen, property, tab] = path.split('/');
  switch (screen) {
    case 'login': return 'Login';
    case 'register': return 'Register';
    case 'forgot-password': return 'Recovery';
    case 'properties':
      if (!property) return 'Properties';
      if (tab === 'chat') return 'Messages';
      return ['gas', 'electricity', 'water'].includes(tab) ? 'Meters' : 'Property';
    case 'messages': return 'Messages';
    case 'account': return 'Account';
    case 'notifications': return 'Notifications';
    case 'planning': return 'Planning';
    case 'tariffs': return 'Tariffs';
    case 'admin': return 'Admin';
    default: return 'Other';
  }
}
