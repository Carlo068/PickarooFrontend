function Navbar() {
  return (
    <header className="flex min-h-[68px] items-center gap-9 border-b border-[#e8eaf0] bg-white px-8 max-[640px]:min-h-[60px] max-[640px]:gap-5 max-[640px]:px-[18px]">
      <a
        className="text-xl font-bold tracking-[-0.5px] text-[#25283a] no-underline"
        href="#home"
      >
        Pickaroo
      </a>
      <nav className="flex gap-6 max-[640px]:gap-[14px]" aria-label="Main navigation">
        <a className="text-sm text-[#686d7e] no-underline hover:text-[#5b55d9]" href="#home">
          Home
        </a>
        <a className="text-sm text-[#686d7e] no-underline hover:text-[#5b55d9]" href="#sidebar">
          Browse
        </a>
      </nav>
      <button
        className="ml-auto size-[34px] cursor-pointer rounded-full border-0 bg-[#eeedff] font-inherit text-sm font-semibold text-[#514bd0]"
        type="button"
        aria-label="Account"
      >
        A
      </button>
    </header>
  )
}

export default Navbar