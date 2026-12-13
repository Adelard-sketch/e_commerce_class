import {
  LayoutDashboard, ShoppingBag, Package, Building2, Tags, Image, Percent, Megaphone, CalendarDays,
  Users, CreditCard, BarChart3, Store, Home, Receipt, UserPlus, MessageSquare, MapPin, Coins,
} from 'lucide-react';

/*
 * One navigation definition per role. Every dashboard uses the same layout and behaviour.
 * Labels are English source phrases, translated when rendered (see DashboardLayout).
 * `badge: 'chat'` shows the unread live-chat count next to the item.
 */
export const ADMIN_NAV = [
  {
    title: 'Overview',
    items: [
      { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
      { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
      { to: '/admin/chats', label: 'Support chat', icon: MessageSquare, badge: 'chat' },
    ],
  },
  {
    title: 'Catalogue',
    items: [
      { to: '/admin/products', label: 'Products', icon: Package },
      { to: '/admin/apartments', label: 'Apartments', icon: Building2 },
      { to: '/admin/rentals', label: 'Rental bookings', icon: CalendarDays },
      { to: '/admin/categories', label: 'Categories', icon: Tags },
      { to: '/admin/locations', label: 'Cities', icon: MapPin },
      { to: '/admin/currency', label: 'Currency & rates', icon: Coins },
    ],
  },
  {
    title: 'Marketing',
    items: [
      { to: '/admin/banners', label: 'Banners', icon: Image },
      { to: '/admin/deals', label: 'Deals', icon: Megaphone },
      { to: '/admin/promos', label: 'Promo codes', icon: Percent },
    ],
  },
  {
    title: 'People & payments',
    items: [
      { to: '/admin/agents', label: 'Agents', icon: Users },
      { to: '/admin/payments', label: 'Payments', icon: CreditCard },
    ],
  },
];

export const CUSTOMER_NAV = [
  {
    title: 'My account',
    items: [
      { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
      { to: '/orders', label: 'My orders', icon: Receipt },
      { to: '/messages', label: 'Messages', icon: MessageSquare, badge: 'chat' },
    ],
  },
  {
    title: 'Explore',
    items: [
      { to: '/shop', label: 'Shop products', icon: Store },
      { to: '/apartments', label: 'Find apartments', icon: Home },
      { to: '/agent/apply', label: 'Become an agent', icon: UserPlus },
    ],
  },
];

export const AGENT_NAV = [
  {
    title: 'Agent',
    items: [
      { to: '/agent/dashboard', label: 'Agent dashboard', icon: LayoutDashboard },
      { to: '/orders', label: 'My orders', icon: Receipt },
      { to: '/messages', label: 'Messages', icon: MessageSquare, badge: 'chat' },
    ],
  },
  {
    title: 'Explore',
    items: [
      { to: '/shop', label: 'Shop products', icon: Store },
      { to: '/apartments', label: 'Find apartments', icon: Home },
    ],
  },
];

export function navForRole(role) {
  if (role === 'admin') return { sections: ADMIN_NAV, label: 'Admin console' };
  if (role === 'agent') return { sections: AGENT_NAV, label: 'Agent portal' };
  return { sections: CUSTOMER_NAV, label: 'My account' };
}
