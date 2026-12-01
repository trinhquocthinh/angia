import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { AdminClayIcon, type AdminClayIconName } from './AdminClayIcon';

const NAMES: AdminClayIconName[] = [
  'system-admin',
  'ai-budget',
  'ai-billing',
  'ai-routing',
  'scan-quota',
  'registration',
  'founding-invite',
  'accounts',
  'families',
  'profile-links',
  'security-shield',
  'stats',
  'audit-history',
];

it('hiển thị đúng đường dẫn asset 3D đất sét cục bộ và alt rỗng trang trí', () => {
  for (const name of NAMES) {
    const html = renderToStaticMarkup(<AdminClayIcon name={name} size={44} />);
    expect(html).toContain(`src="/images/admin/${name}-3d.png"`);
    expect(html).toContain('alt=""');
    expect(html).toContain('width="44"');
  }
});
