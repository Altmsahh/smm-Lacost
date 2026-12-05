import React from "react";
import AdminOrdersManager from "@/components/admin/AdminOrdersManager";

export default function AdminRefillPage() {
  return (
    <AdminOrdersManager
      mode="refill"
      title="Refill Management"
      subtitle="Review completed or partial orders and trigger refill processing or balance compensation."
    />
  );
}
