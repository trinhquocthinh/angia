/* global window, document */
// Khôi phục nền sáng/tối và cỡ chữ trước khi dựng giao diện để tránh nháy nền/chữ (SPEC-080).
// Tệp tĩnh cùng origin thay cho script inline vì CSP `script-src 'self'` chặn inline.
try {
  var savedTheme = localStorage.getItem('angia-theme');
  var darkSystem =
    typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme =
    savedTheme === 'dark' ? 'dark' : savedTheme === 'system' ? (darkSystem ? 'dark' : 'light') : 'light';
  document.documentElement.dataset.textSize =
    localStorage.getItem('angia-large-text') === 'true' ? 'large' : 'standard';
} catch {
  document.documentElement.dataset.theme = 'light';
  document.documentElement.dataset.textSize = 'standard';
}
