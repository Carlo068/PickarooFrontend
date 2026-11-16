// Lets the Apollo error link (created outside React) tell the AuthProvider that the session died.
type Listener = () => void

const listeners = new Set<Listener>()

export function onSessionExpired(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function emitSessionExpired(): void {
  listeners.forEach((listener) => listener())
}
