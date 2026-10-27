function Sidebar() {
  return (
    <aside
      className="w-[180px] flex-[0_0_180px] py-2 max-[640px]:w-auto max-[640px]:flex-none max-[640px]:p-0"
      id="sidebar"
    >
      <p className="mb-[14px] text-[11px] font-bold tracking-[1px] text-[#9397a6] max-[640px]:mb-2">
        MENU
      </p>
      <nav
        className="grid gap-[6px] max-[640px]:flex max-[640px]:gap-1"
        aria-label="Sidebar navigation"
      >
        <a
          className="rounded-lg bg-[#eeedff] px-3 py-[10px] text-sm font-semibold text-[#514bd0] no-underline max-[640px]:px-[10px] max-[640px]:py-2"
          href="#home"
        >
          Home
        </a>
        <a
          className="rounded-lg px-3 py-[10px] text-sm text-[#686d7e] no-underline hover:text-[#5b55d9] max-[640px]:px-[10px] max-[640px]:py-2"
          href="#browse"
        >
          Browse
        </a>
        <a
          className="rounded-lg px-3 py-[10px] text-sm text-[#686d7e] no-underline hover:text-[#5b55d9] max-[640px]:px-[10px] max-[640px]:py-2"
          href="#saved"
        >
          Saved
        </a>
      </nav>
    </aside>
  )
}

export default Sidebar