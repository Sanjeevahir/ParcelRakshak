import { useId, useRef, useState } from 'react';

export default function ResponsiveNavigation({
  children,
  className = '',
  menuLabel = 'Menu',
  onClick,
  ...navProps
}) {

  const [open, setOpen] = useState(false);

  const navigationId = useId();

  const menuButton = useRef(null);

  function handleNavigation(event) {
    onClick?.(event);

    if (event.target.closest?.('a')) {
      setOpen(false);
    }
  }

  function handleEscape(event) {
    if (event.key === 'Escape' && open) {
      setOpen(false);
      menuButton.current?.focus();
    }
  }

  return (
    <>
      <button
        ref={menuButton}
        type="button"
        className="pr-menu-toggle"
        aria-expanded={open}
        aria-controls={navigationId}
        onClick={() => setOpen(current => !current)}
        onKeyDown={handleEscape}
      >
        {open ? (
          <span aria-hidden="true">✕</span>
        ) : (
          <span
            className="pr-menu-icon"
            aria-hidden="true"
          >
            <span />
            <span />
            <span />
          </span>
        )}

        {open ? 'Close' : menuLabel}
      </button>

      <nav
        {...navProps}
        id={navigationId}
        className={[
          className,
          'pr-responsive-nav',
          open ? 'pr-nav-open' : ''
        ].filter(Boolean).join(' ')}
        onClick={handleNavigation}
        onKeyDown={handleEscape}
      >
        {children}
      </nav>
    </>
  );
}