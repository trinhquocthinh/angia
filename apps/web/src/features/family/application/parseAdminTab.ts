const ADMIN_TAB_KEYS = ['overview', 'families', 'stats', 'audit'] as const;

export type AdminTabKey = (typeof ADMIN_TAB_KEYS)[number];

export function parseAdminTab(value: unknown): AdminTabKey | undefined {
  return ADMIN_TAB_KEYS.find((key) => key === value);
}

export function resolveAdminTab(tab: AdminTabKey | undefined): AdminTabKey {
  return tab ?? 'overview';
}
