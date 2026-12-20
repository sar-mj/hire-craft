import { APP_TEXT, NAV_ITEMS } from '../../constants/app'
import './Sidebar.scss'

export function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="brand"><span>{APP_TEXT.brandMark}</span> {APP_TEXT.brand}</div>
      <nav>
        {NAV_ITEMS.map((item) => (
          <a className={item.active ? 'active' : ''} href={item.href} key={item.href}>{item.label}</a>
        ))}
      </nav>
      <div className="sidebar-note">
        <strong>{APP_TEXT.groundedTitle}</strong>
        <span>{APP_TEXT.groundedDescription}</span>
      </div>
    </aside>
  )
}
