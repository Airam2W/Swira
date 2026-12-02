export function ThemeToggle({ theme, onToggle, t }) {
  const goesToLight = theme === "dark";
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={goesToLight ? t.theme.switchToLight : t.theme.switchToDark}
      title={goesToLight ? t.theme.switchToLight : t.theme.switchToDark}
      onClick={onToggle}
    >
      {goesToLight ? (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M20.2 15.3A8.5 8.5 0 0 1 8.7 3.8 8.6 8.6 0 1 0 20.2 15.3Z" />
          <path d="m17 3 .5 1.5L19 5l-1.5.5L17 7l-.5-1.5L15 5l1.5-.5L17 3Z" />
        </svg>
      )}
    </button>
  );
}
