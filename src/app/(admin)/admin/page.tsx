import React from "react";
import AdminOrdersManager from "@/components/admin/AdminOrdersManager";

export default function AdminHomePage() {
  return (
    <AdminOrdersManager
      mode="all"
      title="Admin Order Control Center"
      subtitle="Receive incoming customer orders in real time, track execution, complete, refill, or cancel and refund."
    />
  );
}
