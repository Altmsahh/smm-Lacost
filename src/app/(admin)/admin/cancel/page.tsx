import React from "react";
import AdminOrdersManager from "@/components/admin/AdminOrdersManager";

export default function AdminCancelPage() {
  return (
    <AdminOrdersManager
      mode="cancel"
      title="إدارة الإلغاء والاسترداد (Cancel)"
      subtitle="إلغاء الطلبات المعلقة أو الجارية وإرجاع قيمتها تلقائياً إلى رصيد العميل."
    />
  );
}
