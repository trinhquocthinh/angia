import { SeasonalLogoHat } from '@src/shared/seasonal/SeasonalLogoHat';

export function LoginBrand() {
  return (
    <header className="login-brand-header">
      <div className="login-logo-tile">
        <img src="/logo.webp" width="72" height="72" alt="" />
        <SeasonalLogoHat />
      </div>
      <div>
        <h1>ANGEN</h1>
        <p className="login-brand-caption">Sổ tay sức khỏe gia đình</p>
      </div>
      <p className="login-mobile-tagline">
        Chăm chút từng thói quen,
        <br />
        chở che từng thế hệ.
      </p>
    </header>
  );
}
