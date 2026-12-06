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

## 3. Viền tuyết đọng, nhũ băng góc & tuyết rơi xanh băng (Mẫu 5)

Chỉ áp dụng cho **header desktop** và **thanh menu dưới di động** (không rơi toàn màn hình), tất cả lớp trang trí đều `aria-hidden="true"`, `pointer-events: none`, chỉ animate `transform`/`opacity` và tự tắt hẳn tuyết rơi khi `@media (prefers-reduced-motion: reduce)`:

- `SeasonalSnowEdge` (`apps/web/src/shared/seasonal/SeasonalSnowEdge.tsx`):
  - `variant="header"` gắn trong `.profile-topbar-shell` (`ProfileTopbar.tsx`): gồm dải tuyết đọng viền trên, nhũ băng hai góc, ánh sao băng và 24 bông tuyết cố định (18 bông rơi + 6 bông đọng trên viền rồi mờ dần).
  - `variant="bottom-nav"` gắn trong `RoleNavigation.tsx`: gồm dải tuyết đọng hai bên chừa khoảng cho nút `+` giữa và 14 bông tuyết cố định (10 bông rơi + 4 bông đọng trên viền). Ẩn trên màn hình `≥ 768px` khi thanh điều hướng chuyển sang dạng cột dọc.
- `SeasonalTabSnowCap` (`apps/web/src/shared/seasonal/SeasonalTabSnowCap.tsx`): gắn trong `.role-navigation-icon-wrap` của `RoleNavigation.tsx`, hiện mượt mũ tuyết nhỏ phía trên biểu tượng của tab đang chọn (`data-active="true"`).
- Bảng màu khai báo qua CSS custom properties `--color-seasonal-*` tại `apps/web/src/shared/styles/tokens.css` (theme sáng xanh đậm `#3b8fb0`, `#5fb3c9`, `#2f7f73` kèm viền/bóng; theme tối `:root[data-theme='dark']` xanh sáng `#b1dcd1`, `#9fd8ec`, `#e6f7ff`).
- Danh sách bông tuyết là mảng hằng số cố định tại `seasonalSnowFlakes.ts` (không dùng `Math.random`) để render nhất quán.
