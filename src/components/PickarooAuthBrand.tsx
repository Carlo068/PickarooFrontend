import { Link } from 'react-router'

function PickarooAuthBrand() {
  return (
    <Link className="mx-auto block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--pickaroo-orange)" to="/" aria-label="Pickaroo">
      <img
        src="/pickaroo-auth-logo.png"
        alt=""
        width="1024"
        height="1024"
        className="h-22 w-22 object-contain"
      />
    </Link>
  )
}

export default PickarooAuthBrand
