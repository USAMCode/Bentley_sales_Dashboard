import {
  Award, BarChart3, CheckSquare, Clock, Filter, IndianRupee, LayoutGrid, Map, Package, Phone, RefreshCw, Tag, Target, TrendingUp, User, type LucideIcon,
} from 'lucide-react';

export type TabId =
  | 'master' | 'command' | 'scorecard' | 'leads' | 'conversion' | 'pipeline' | 'growth' | 'products'
  | 'regions' | 'segments' | 'activities' | 'engagement' | 'goals' | 'billing' | 'renewals';

export interface NavItem { id: TabId; label: string; path: string; icon: LucideIcon; group: string }

/** Same 15 views and 5 groups as the original sidebar. */
export const NAV: NavItem[] = [
  { id: 'master', label: 'Management Overview', path: '/overview', icon: BarChart3, group: 'Overview' },
  { id: 'command', label: 'Command Center', path: '/command', icon: LayoutGrid, group: 'Overview' },
  { id: 'scorecard', label: 'Employee Scorecard', path: '/scorecard', icon: Award, group: 'Overview' },
  { id: 'leads', label: 'Leads', path: '/leads', icon: User, group: 'Pipeline' },
  { id: 'conversion', label: 'Conversion', path: '/conversion', icon: Filter, group: 'Pipeline' },
  { id: 'pipeline', label: 'Pipeline & Aging', path: '/pipeline', icon: Clock, group: 'Pipeline' },
  { id: 'growth', label: 'Funnel Growth', path: '/growth', icon: TrendingUp, group: 'Pipeline' },
  { id: 'products', label: 'Products', path: '/products', icon: Package, group: 'Segments' },
  { id: 'regions', label: 'Regions', path: '/regions', icon: Map, group: 'Segments' },
  { id: 'segments', label: 'Sources & Customers', path: '/sources', icon: Tag, group: 'Segments' },
  { id: 'activities', label: 'Activities', path: '/activities', icon: CheckSquare, group: 'Engagement' },
  { id: 'engagement', label: 'Check-ins & Calls', path: '/engagement', icon: Phone, group: 'Engagement' },
  { id: 'goals', label: 'Goals & Forecast', path: '/goals', icon: Target, group: 'Planning' },
  { id: 'billing', label: 'Billing & Closure', path: '/billing', icon: IndianRupee, group: 'Planning' },
  { id: 'renewals', label: 'Renewals', path: '/renewals', icon: RefreshCw, group: 'Planning' },
];
export const DEFAULT_PATH = '/command';
