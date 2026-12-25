/** Device preferences shared by the settings page and the game screens. */
type Preference = 'sound' | 'haptics';
const key = (p: Preference) => `quizwhiz:${p}`;

export function getPreference(p: Preference): boolean {
  try {
    return localStorage.getItem(key(p)) !== 'off';
  } catch {
    return true;
  }
}

export function setPreference(p: Preference, on: boolean) {
  try {
    localStorage.setItem(key(p), on ? 'on' : 'off');
  } catch {
    // Private browsing: the setting lasts until the page closes.
  }
}

export function buzz(pattern: number | number[]) {
  if (getPreference('haptics')) navigator.vibrate?.(pattern);
}
