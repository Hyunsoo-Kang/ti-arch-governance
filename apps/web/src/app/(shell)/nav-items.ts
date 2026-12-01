export type NavIcon =
  | 'home'
  | 'users'
  | 'audit'
  | 'taxonomy'
  | 'principles'
  | 'catalog'
  | 'baselines'
  | 'radar'
  | 'adrs'
  | 'timeline'
  | 'reviews'
  | 'gates'
  | 'compliance'
  | 'assessments'
  | 'campaigns'
  | 'templates'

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
