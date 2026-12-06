import AdminShell from '@/components/AdminShell';

export const metadata = {
  title: {
    default: 'Administrative Portal | Dear Misu',
    template: '%s | Dear Misu Admin',
  },
  description: 'Unified administrative portal for Dear Misu operations, review moderation, and campaign management.',
};

export default function AdminPortalLayout({ children }) {
  return <AdminShell>{children}</AdminShell>;
}
