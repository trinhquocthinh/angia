# Giao diện mùa Noel (AN GEN)

Tự động kích hoạt hằng năm từ **01/12 00:00** đến hết **26/12 23:59** theo giờ Việt Nam (`Asia/Ho_Chi_Minh`). Ngoài khoảng này giao diện giữ nguyên mặc định.

## Kiểm thử nhanh (QA)

Thêm query string vào URL để bật hoặc tắt bất kể ngày hiện tại:

- Bật ép: `?season=noel`
- Tắt ép: `?season=off`

## 1. Nối vào `RoleNavigationIcon` và nút "Thêm đơn"

Trong `apps/web/src/shared/layout/RoleNavigationIcon.tsx`:

```tsx
import type { NavigationItemId } from './navigationItems';
import { seasonalNavIconSrc } from '@src/shared/seasonal/seasonalNavIcon';
import { useChristmasSeason } from '@src/shared/seasonal/useChristmasSeason';

export function RoleNavigationIcon({ id, active }: { id: NavigationItemId; active: boolean }) {
  const isNoel = useChristmasSeason();
  const src = seasonalNavIconSrc(id, isNoel, NAV_ICON_SRC[id]);
  return (
    <img
      className="role-navigation-icon"
      src={src}
      width="28"
      height="28"
      decoding="sync"
      data-active={active}
      alt=""
    />
  );
}
```

Với nút "Thêm đơn" ở `apps/web/src/shared/layout/RoleNavigationAddLink.tsx`, khi `isNoel === true` có thể thay nội dung trong `.role-navigation-add-circle` bằng ảnh `/images/seasonal/noel/add.svg` (`width={48} height={48} alt=""`).

## 2. Đặt mũ Noel lên logo (topbar và đăng nhập)

Bọc thẻ `<img>` logo trong khung `relative inline-flex` rồi đặt `<SeasonalLogoHat />` bên trong:

- Desktop topbar (`apps/web/src/features/profiles/presentation/components/ProfileTopbar.tsx`):

```tsx
import { SeasonalLogoHat } from '@src/shared/seasonal/SeasonalLogoHat';

<span className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center">
  <img src="/logo.webp" alt="" className="h-10 w-10 object-contain" />
  <SeasonalLogoHat />
</span>;
```

- Mobile topbar (`apps/web/src/features/profiles/presentation/components/MobileTopbar.tsx`): thêm `relative` vào thẻ `<a>` bọc logo rồi đặt `<SeasonalLogoHat />` cạnh `<img src="/logo.webp" ... />`.
- Màn hình đăng nhập (`apps/web/src/features/account/presentation/LoginBrand.tsx` và `apps/web/src/features/auth/presentation/components/AuthBrand.tsx`): đặt `relative inline-flex` ở khung bọc logo (`.login-logo-tile` đã có khung riêng) rồi thêm `<SeasonalLogoHat />`.

## 3. Đặt `<Snowfall />` ở root layout

Trong `apps/web/src/app/routes/__root.tsx`:

```tsx
import { Snowfall } from '@src/shared/seasonal/Snowfall';

export const Route = createRootRoute({
  component: () => (
    <main className="min-h-dvh">
      <Snowfall />
      <SessionBoundary>
        <Outlet />
      </SessionBoundary>
    </main>
  ),
});
```

Lớp tuyết dùng CSS thuần (`z-index: 35`, `pointer-events: none`, `aria-hidden="true"`), nằm trên nội dung nhưng dưới thanh điều hướng cố định và hộp thoại `<dialog>`, tự giảm một nửa số bông trên màn hình `< 768px` và tắt hoàn toàn khi bật `prefers-reduced-motion: reduce`.
