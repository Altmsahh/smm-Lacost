import React from "react";
import AdminOrdersManager from "@/components/admin/AdminOrdersManager";

export default function AdminOrdersPage() {
  return (
    <AdminOrdersManager
      mode="all"
      title="Orders Management"
      subtitle="View all customer orders across the server, update statuses, and manage execution."
    />
  );
}
