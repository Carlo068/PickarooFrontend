import { useState } from 'react'
import Footer from './components/Footer'
import MainContent from './components/MainContent'
import Navbar from './components/Navbar'

function App() {
  const [search, setSearch] = useState('')

  return (
    <div className="min-vh-100 bg-body-tertiary">
      <Navbar search={search} onSearchChange={setSearch} />
      <main id="home"><MainContent search={search} onSearchChange={setSearch} /></main>
      <Footer />
    </div>
  )
}

export default App
