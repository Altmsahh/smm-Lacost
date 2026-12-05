import React from "react";
import AdminOrdersManager from "@/components/admin/AdminOrdersManager";

export default function AdminRefillPage() {
  return (
    <AdminOrdersManager
      mode="refill"
      title="إدارة التعويضات (Refill)"
      subtitle="مراجعة الطلبات المكتملة أو الجزئية وتنفيذ إعادة التعبئة أو التعويض المالي."
    />
  );
}
