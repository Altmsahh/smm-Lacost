import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const dbUrl = process.env.DATABASE_URL?.trim();
if (!dbUrl) {
  console.error(
    "ERROR: Set DATABASE_URL in your test .env file before running demo seed."
  );
  process.exit(1);
}

const prisma = new PrismaClient({ datasourceUrl: dbUrl });

async function main() {
  const datasetPath = path.join(process.cwd(), "demo-data", "mock-customers.json");
  const dataset = JSON.parse(fs.readFileSync(datasetPath, "utf8"));
  const hashedPassword = await bcrypt.hash(dataset.defaultTestPassword || "Test@123456", 10);

  console.log("Seeding dummy test users...");
  const usersByUsername = new Map();

  for (const c of dataset.customers) {
    const user = await prisma.user.upsert({
      where: { username: c.username },
      update: {
        email: c.email,
        whatsapp: c.whatsapp,
        role: c.role,
        status: c.status,
        balance: c.balanceUsd,
        preferredLanguage: c.preferredLanguage,
        timezone: c.timezone,
      },
      create: {
        username: c.username,
        email: c.email,
        whatsapp: c.whatsapp,
        password: hashedPassword,
        role: c.role,
        status: c.status,
        balance: c.balanceUsd,
        apiKey: c.apiKey,
        preferredLanguage: c.preferredLanguage,
        timezone: c.timezone,
      },
    });
    usersByUsername.set(c.username, user);
  }

  console.log("Seeding dummy categories and services...");
  const categoriesBySlug = new Map();
  for (const cat of dataset.categories) {
    const savedCat = await prisma.serviceCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, sortOrder: cat.sortOrder },
      create: cat,
    });
    categoriesBySlug.set(cat.slug, savedCat);
  }

  const servicesByName = new Map();
  for (const svc of dataset.services) {
    const category = categoriesBySlug.get(svc.categorySlug);
    if (!category) continue;
    let existing = await prisma.service.findFirst({
      where: { name: svc.name, categoryId: category.id },
    });
    if (!existing) {
      existing = await prisma.service.create({
        data: {
          categoryId: category.id,
          name: svc.name,
          description: svc.description,
          rate: svc.rate,
          minQuantity: svc.minQuantity,
          maxQuantity: svc.maxQuantity,
          type: svc.type || "default",
          isActive: true,
        },
      });
    }
    servicesByName.set(svc.name, existing);
  }

  console.log("Seeding dummy orders, transactions, and tickets...");
  for (const ord of dataset.orders) {
    const user = usersByUsername.get(ord.username);
    const service = servicesByName.get(ord.serviceName);
    if (!user || !service) continue;

    const exists = await prisma.order.findFirst({
      where: { userId: user.id, link: ord.link, serviceName: ord.serviceName },
    });
    if (!exists) {
      await prisma.order.create({
        data: {
          userId: user.id,
          serviceId: service.id,
          serviceName: ord.serviceName,
          link: ord.link,
          quantity: ord.quantity,
          charge: ord.charge,
          startCount: ord.startCount,
          remains: ord.remains,
          status: ord.status,
        },
      });
    }
  }

  const ahmed = usersByUsername.get("ahmed_test");
  if (ahmed) {
    const existingTx = await prisma.transaction.findFirst({
      where: { userId: ahmed.id, description: { contains: "إيداع تجريبي" } },
    });
    if (!existingTx) {
      await prisma.transaction.create({
        data: {
          userId: ahmed.id,
          type: "deposit",
          amount: 50,
          balanceBefore: 75.5,
          balanceAfter: 125.5,
          description:
            "إيداع تجريبي فودافون كاش (2750 ج.م = $50.00 دولار) — المحفظة: 01000000001 — المبلغ المحول: 2750 ج.م",
        },
      });
    }

    const existingTicket = await prisma.ticket.findFirst({
      where: { userId: ahmed.id, subject: "تذكرة اختبار تجريبية" },
    });
    if (!existingTicket) {
      await prisma.ticket.create({
        data: {
          userId: ahmed.id,
          subject: "تذكرة اختبار تجريبية",
          status: "answered",
          messages: {
            create: [
              { body: "مرحباً، هذا طلب اختبار لمتابعة سرعة التنفيذ.", isStaff: false },
              { body: "أهلاً بك، تم فحص الطلب وجارٍ التنفيذ بشكل طبيعي.", isStaff: true },
            ],
          },
        },
      });
    }
  }

  console.log("Demo data seeded successfully!");
  console.log(`Test password for all demo accounts: ${dataset.defaultTestPassword}`);
}

main()
  .catch((err) => {
    console.error("Failed to seed demo data:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
