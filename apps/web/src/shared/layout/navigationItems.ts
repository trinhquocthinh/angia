export function navigationItems(personal: boolean) {
  return [
    {
      id: 'today',
      label: 'Hôm nay',
      desktopLabel: 'Liều hôm nay',
      to: '/',
      icon: '/icons/mobile-nav-home-3d.svg',
    },
    {
      id: 'profiles',
      label: personal ? 'Hồ sơ của tôi' : 'Hồ sơ',
      desktopLabel: personal ? 'Hồ sơ của tôi' : 'Hồ sơ gia đình',
      to: personal ? '/my-profile' : '/',
      icon: '/images/household/stitch/family.svg',
    },
    ...(!personal
      ? [
          {
            id: 'documents',
            label: 'Giấy tờ',
            desktopLabel: 'Giấy tờ chờ duyệt',
            to: '/review',
            icon: '/icons/mobile-nav-pending-3d.svg',
          } as const,
        ]
      : []),
    {
      id: 'household',
      label: 'Nhà',
      desktopLabel: 'Nhà của tôi',
      to: '/family/home',
      icon: '/images/household/stitch/create-house.svg',
    },
  ] as const;
}
