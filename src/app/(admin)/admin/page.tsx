import React from "react";
import AdminOrdersManager from "@/components/admin/AdminOrdersManager";

export default function AdminHomePage() {
  return (
    <AdminOrdersManager
      mode="all"
      title="مركز استقبال الطلبات والتحكم"
      subtitle="استقبل طلبات العملاء لحظياً، تابع حالات التنفيذ، وقم بالإكمال أو الإلغاء والتعويض المباشر."
    />
  );
}
