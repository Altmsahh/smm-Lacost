import React from "react";
import AdminOrdersManager from "@/components/admin/AdminOrdersManager";

export default function AdminOrdersPage() {
  return (
    <AdminOrdersManager
      mode="all"
      title="إدارة الطلبات (Orders)"
      subtitle="عرض جميع طلبات العملاء في السيرفر وتحديث حالتها والتحكم الكامل بها."
    />
  );
}
