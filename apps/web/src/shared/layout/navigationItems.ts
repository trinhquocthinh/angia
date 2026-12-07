export type NavigationItemId = 'today' | 'profiles' | 'documents' | 'household';

export type NavigationItem = {
  id: NavigationItemId;
  label: string;
  desktopLabel: string;
  to: '/' | '/my-profile' | '/review' | '/family/home';
};

export function navigationItems(
  personal: boolean,
  options: { showToday?: boolean } = {},
): readonly NavigationItem[] {
  const showToday = options.showToday ?? true;
  return [
    ...(showToday
      ? [
          {
            id: 'today',
            label: 'Liều tuần',
            desktopLabel: 'Liều trong tuần',
            to: '/',
          } as const,
        ]
      : []),
    {
      id: 'profiles',
      label: personal ? 'Hồ sơ của tôi' : 'Hồ sơ',
      desktopLabel: personal ? 'Hồ sơ của tôi' : 'Hồ sơ gia đình',
      to: personal ? '/my-profile' : '/',
    },
    ...(!personal
      ? [
          {
            id: 'documents',
            label: 'Chờ duyệt',
            desktopLabel: 'Giấy tờ chờ duyệt',
            to: '/review',
          } as const,
        ]
      : []),
    {
      id: 'household',
      label: 'Nhà',
      desktopLabel: 'Nhà của tôi',
      to: '/family/home',
    },
  ];
}
