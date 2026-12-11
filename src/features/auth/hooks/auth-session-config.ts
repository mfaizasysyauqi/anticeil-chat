export const isDevLoginEnabled =
  import.meta.env.VITE_ENABLE_DEV_LOGIN === 'true' ||
  import.meta.env.DEV ||
  (typeof window !== 'undefined' &&
    (window.location.hostname.startsWith('dev.') ||
      window.location.hostname.startsWith('dev-') ||
      window.location.hostname.includes('localhost') ||
      window.location.hostname.includes('127.0.0.1')));

export const MOCK_DEV_USERS = [
  {
    id: 'usr_fathur',
    email: 'fathur@anticeil.com',
    firstName: 'Fathur',
    lastName: '',
    name: 'Fathur',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=128&q=80',
    imageUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=128&q=80',
    role: 'DEVELOPER',
  },
  {
    id: 'usr_dev_agent_2',
    email: 'agent-2@anticeil.dev',
    firstName: 'AI Agent',
    lastName: 'Beta',
    name: 'AI Agent Beta ⚡',
    avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=agent2',
    imageUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=agent2',
    role: 'TESTER',
  },
  {
    id: 'usr_dev_admin',
    email: 'admin@anticeil.dev',
    firstName: 'Dev',
    lastName: 'Admin',
    name: 'Dev Admin 🛡️',
    avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=admin',
    imageUrl: 'https://api.dicebear.com/7.x/bottts/svg?seed=admin',
    role: 'ADMIN',
  },
];
