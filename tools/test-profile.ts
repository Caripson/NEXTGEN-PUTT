/** Keep reproducible graphics, language and replay settings in isolated
 * Playwright fixtures. Real browser workspaces are never modified. */
export function returningProfile() {
  localStorage.setItem('ngputt.privacy.v1', JSON.stringify({ preferences: true, history: true }))
  document.cookie = 'ngputt.intro.v1=1; SameSite=Lax'
}
