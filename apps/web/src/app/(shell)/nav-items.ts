export type NavIcon = 'home' | 'users' | 'audit' | 'taxonomy' | 'principles' | 'catalog'

export interface NavItem {
  href: string
  label: string
  icon: NavIcon
  exact?: boolean
}

export interface NavGroup {
  label: string
  items: NavItem[]
}
