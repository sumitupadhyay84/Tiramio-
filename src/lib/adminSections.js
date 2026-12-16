export const ADMIN_SECTIONS = [
  {
    id: 'overview',
    label: 'Overview',
    shortLabel: 'Overview',
    href: '/admin',
    group: 'Core',
    description: 'Central administrative dashboard with live health and quick access across all management modules.',
    ctaLabel: 'Open Overview',
    icon: 'overview',
    exact: true,
    capabilities: [],
  },
  {
    id: 'reviews',
    order: 1,
    label: 'Review Management',
    shortLabel: 'Reviews',
    href: '/admin/reviews',
    group: 'Operations',
    description: 'Moderate customer reviews, verify purchase evidence, inspect revisions, and track append-only audit logs.',
    ctaLabel: 'Manage Reviews',
    icon: 'reviews',
    badgeKey: 'pendingReviews',
    badgeLabel: 'pending',
    capabilities: ['Moderation Queue', 'Purchase Verification', 'Audit Trail'],
  },
  {
    id: 'campaigns',
    order: 2,
    label: 'Campaign Management',
    shortLabel: 'Campaigns',
    href: '/admin/campaigns',
    group: 'Marketing',
    description: 'Configure Society Special Spin & Win campaigns, prize odds, analytics, participant lookups, and coupon claims.',
    ctaLabel: 'Manage Campaigns',
    icon: 'campaigns',
    badgeKey: 'activeCampaigns',
    badgeLabel: 'active',
    capabilities: ['Spin & Win Rules', 'Prize Probabilities', 'Claims & Analytics'],
  },
  {
    id: 'products',
    order: 3,
    label: 'Product Management',
    shortLabel: 'Products',
    href: '/admin/products',
    group: 'Operations',
    description: 'Manage product availability across the storefront and order flows.',
    ctaLabel: 'Manage Products',
    icon: 'products',
    capabilities: ['Stock Availability', 'Bulk Updates'],
  },
];

export function getAdminSectionByPath(pathname = '/admin') {
  const cleanPath = String(pathname || '/admin').replace(/\/+$/, '') || '/admin';
  const exactMatch = ADMIN_SECTIONS.find(section => section.href === cleanPath);
  if (exactMatch) return exactMatch;

  const prefixMatches = ADMIN_SECTIONS
    .filter(section => !section.exact && cleanPath.startsWith(`${section.href}/`))
    .sort((a, b) => b.href.length - a.href.length);

  return prefixMatches[0] || ADMIN_SECTIONS[0];
}

export function getAdminSectionsGrouped() {
  const groups = [];
  const byGroup = new Map();

  for (const section of ADMIN_SECTIONS) {
    const groupName = section.group || 'Modules';
    if (!byGroup.has(groupName)) {
      const entry = { name: groupName, items: [] };
      byGroup.set(groupName, entry);
      groups.push(entry);
    }
    byGroup.get(groupName).items.push(section);
  }

  return groups;
}

export function getManageableAdminSections() {
  return ADMIN_SECTIONS.filter(section => section.id !== 'overview');
}
