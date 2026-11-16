import { useLocation } from 'react-router'

/** Exposes the router location so tests can assert the exact URL. */
function LocationProbe() {
  const { pathname, search } = useLocation()
  return <div data-testid="location">{pathname + search}</div>
}

export default LocationProbe
