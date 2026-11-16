import { useState } from 'react'
import Footer from '../components/Footer'
import Navbar from '../components/Navbar'
import Storefront from '../components/Storefront'

function StorefrontPage() {
  const [search, setSearch] = useState('')

  return (
    <div className="min-h-screen bg-(--pickaroo-page)">
      <Navbar search={search} onSearchChange={setSearch} />
      <main id="home"><Storefront search={search} onSearchChange={setSearch} /></main>
      <Footer />
    </div>
  )
}

export default StorefrontPage
