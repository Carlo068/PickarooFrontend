// The draft token of the store application lives in sessionStorage only: it gives access to the application, so
// it must not outlive the tab (never localStorage), and nothing else of the application (email, personal data) is
// stored. Closing the tab ends the access; verifying the email again resumes the same application.
const KEY = 'pickaroo.storeApplication.token'

export function readDraftToken(): string | null {
  try {
    return window.sessionStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function saveDraftToken(token: string) {
  try {
    window.sessionStorage.setItem(KEY, token)
  } catch {
    // Storage unavailable: the token lives in memory for this page only.
  }
}

export function clearDraftToken() {
  try {
    window.sessionStorage.removeItem(KEY)
  } catch {
    // Nothing stored.
  }
}
