import type { Metadata } from "next";
import { NotificationsList } from "@/components/notifications/notifications-list";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function NotificationsPage() {
  return <NotificationsList />;
}
