import Footer from './components/Footer'
import Home from './components/Home'
import Navbar from './components/Navbar'
import Sidebar from './components/Sidebar'

function App() {
  return (
    <div className="flex min-h-screen flex-col bg-[#f8f9fc]">
      <Navbar />
      <div className="mx-auto flex w-full max-w-[1200px] flex-1 gap-8 p-8 max-[640px]:flex-col max-[640px]:gap-4 max-[640px]:p-[18px]">
        <Sidebar />
        <main
          className="flex flex-1 items-start justify-center rounded-[14px] border border-[#e8eaf0] bg-white px-6 py-16 max-[640px]:min-h-[280px] max-[640px]:px-[18px] max-[640px]:py-[52px]"
          id="home"
        >
          <Home />
        </main>
      </div>
      <Footer />
    </div>
  )
}

export default App
