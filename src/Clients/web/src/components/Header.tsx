export function Header() {
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <a className="brand-mark" href="/" aria-label="VELORA — صفحه‌ی اصلی">
          <span className="brand-glyph" aria-hidden="true">
            V
          </span>
          <span className="brand-text">
            <strong>VELORA</strong>
            <small>ماشین، انتخاب مطمئن</small>
          </span>
        </a>
        <nav className="site-nav" aria-label="ناوبری اصلی">
          <a href="#catalog">کاتالوگ</a>
          <a href="#brands">برندها</a>
          <a href="#about">درباره</a>
        </nav>
      </div>
    </header>
  );
}
