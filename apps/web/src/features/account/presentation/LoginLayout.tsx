import type { ReactNode } from 'react';
import { SeasonalSnowEdge } from '@src/shared/seasonal/SeasonalSnowEdge';
import { LoginBrand } from './LoginBrand';
import { LoginFeatures } from './LoginFeatures';
import { LoginIcon } from './LoginIcon';
import './login-layout.css';
import './login-details.css';
import './login-form.css';
import './login-motion.css';
import './login-mobile.css';

export function LoginLayout({
  children,
  titleId = 'login-title',
  clayIcons = false,
}: {
  children: ReactNode;
  titleId?: string;
  clayIcons?: boolean;
}) {
  return (
    <div className="login-screen">
      {/* Khung ngoài giữ tuyết Noel trên mép thẻ; thẻ desktop có overflow hidden nên không đặt tuyết bên trong. */}
      <div className="login-shell-frame">
        <SeasonalSnowEdge variant="header" />
        <div className="login-shell">
          <aside className="login-brand-panel">
            <LoginBrand />
            <div className="login-intro">
              <h2>
                Chăm chút từng thói quen,
                <br />
                chở che từng thế hệ.
              </h2>
              <p>Nơi lưu giữ những điều nhỏ mỗi ngày, cùng chăm sóc sức khỏe của cả nhà.</p>
            </div>
            <div className="login-desktop-features">
              <LoginFeatures clayIcons={clayIcons} />
            </div>
            <p className="login-brand-trust">
              <LoginIcon name="shield" />
              Không gian riêng của gia đình bạn
            </p>
          </aside>
          <section className="login-form-panel" aria-labelledby={titleId}>
            {children}
          </section>
        </div>
      </div>
      <footer className="login-footer">
        <LoginIcon name="shield" />
        <span>AN GEN · Cùng chăm sóc, cùng an tâm</span>
      </footer>
    </div>
  );
}
