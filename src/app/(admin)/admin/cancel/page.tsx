import React from "react";
import AdminOrdersManager from "@/components/admin/AdminOrdersManager";

export default function AdminCancelPage() {
  return (
    <AdminOrdersManager
      mode="cancel"
      title="Cancel & Refund Queue"
      subtitle="Cancel pending or in-progress orders and automatically refund charges back to user balances."
    />
  );
}
