function Home() {
  return (
    <section className="max-w-[480px] text-center">
      <p className="mb-[14px] text-[11px] font-bold tracking-[1px] text-[#716be1]">
        HOME
      </p>
      <h1 className="mb-3 text-[clamp(28px,5vw,40px)] leading-[1.15] font-bold tracking-[-1.2px] text-[#25283a]">
        Welcome to Pickaroo
      </h1>
      <p className="mb-[26px] text-base text-[#777c8c]">
        A simple space for your next big idea.
      </p>
      <a
        className="inline-flex rounded-lg bg-[#625cdb] px-[18px] py-[10px] text-sm font-semibold text-white no-underline hover:bg-[#514bd0]"
        href="#browse"
      >
        Get started
      </a>
    </section>
  )
}

export default Home