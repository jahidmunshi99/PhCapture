// Resolves the user's theme choice to the theme actually shown.
export function resolveTheme(choice, systemPrefersDark) {
  if (choice === 'light' || choice === 'dark') return choice
  return systemPrefersDark ? 'dark' : 'light'
}

export function applyTheme(theme, root = document.documentElement) {
  root.dataset.theme = theme
}
