function Sidebar() {
  return (
    <aside className="brand-sidebar" id="sidebar">
      <p className="sidebar-label">TU ESPACIO</p>
      <nav className="sidebar-nav" aria-label="Navegación del dashboard">
        <a className="active" href="#home"><span>⌂</span> Inicio</a>
        <a href="#productos"><span>◈</span> Catálogo</a>
        <a href="#saved"><span>♡</span> Favoritos</a>
      </nav>
      <div className="sidebar-promo">
        <span>OFERTA DEL DÍA</span>
        <strong>Hasta 30% off</strong>
        <small>En productos seleccionados</small>
      </div>
    </aside>
  )
}

export default Sidebar
