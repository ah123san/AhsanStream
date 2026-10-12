import { backend } from './contracts';

const destinations = {
  home: '',
  devices: '/profile/devices',
  support: '/support',
  'close-account': '/settings/manage?action=close-account',
} as const;
export type WebsiteSection = keyof typeof destinations;

// Browser actions contain no app key, user ID or automatic deletion command.
export function viewerWebsiteUrl(section: unknown): string {
  if (typeof section !== 'string' || !Object.hasOwn(destinations, section))
    throw new Error('Unsupported website action.');
  return backend + destinations[section as WebsiteSection];
}
