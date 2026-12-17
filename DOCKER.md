# دليل استضافة SMM Panel باستخدام Docker

هذا الدليل يوضّح كيفية تشغيل الموقع على أي VPS أو منصة استضافة تدعم Docker (مثل Coolify، Dokploy، Easypanel، Portainer، أو Ubuntu VPS مع Nginx/Caddy).

---

## 1) التشغيل السريع على VPS (مع PostgreSQL مدمج)

### الخطوة 1: تجهيز ملف البيئة `.env`
```bash
cp .env.docker.example .env
nano .env
```

تأكد من تعديل القيم الأساسية التالية:
- `POSTGRES_PASSWORD`: كلمة مرور قوية (حروف وأرقام فقط بدون رموز خاصة مثل `@` أو `/`).
- `JWT_SECRET` و `SESSION_SECRET`: ولّد كل واحدة منها عشوائياً:
  ```bash
  openssl rand -hex 32
  ```
- `NEXT_PUBLIC_SITE_URL`: رابط الدومين الفعلي مثل `https://your-domain.com`.
- `GOOGLE_CLIENT_ID` و `GOOGLE_CLIENT_SECRET`: لو مفعّل تسجيل الدخول بجوجل (وتأكد من إضافة `https://your-domain.com/api/auth/google/callback` في Google Cloud Console).

### الخطوة 2: بناء وتشغيل المشروع
```bash
docker compose up -d --build
```

ما الذي يحدث تلقائياً؟
1. يتم تشغيل حاوية PostgreSQL (`smm-panel-db`) مع حفظ البيانات في Volume دائم (`postgres_data`).
2. تنتظر حاوية التطبيق (`smm-panel-app`) حتى تصبح قاعدة البيانات جاهزة (`healthy`).
3. لأن `AUTO_DB_PUSH=true` مفعّلة افتراضياً، يتم مزامنة جداول Prisma تلقائياً عند التشغيل.
4. يعمل الموقع على المنفذ `3000` (أو قيمة `APP_PORT` في `.env`) ويتم فحص حالته تلقائياً عبر `/api/health`.

### الخطوة 3: التأكد من أن كل شيء يعمل
```bash
docker compose ps
curl http://127.0.0.1:3000/api/health
```
الاستجابة المتوقعة:
```json
{"status":"ok","database":"connected","timestamp":"..."}
```

---

## 2) ربط الدومين بشهادة SSL (HTTPS)

### الخيار الأسهل: تشغيل Caddy المدمج (شهادة SSL تلقائية بأمر واحد)
ملف [Caddyfile](./Caddyfile) وخدمة `caddy` جاهزة بالفعل داخل `docker-compose.yml`:
1. تأكد إن سجل الـ DNS (`A Record`) للدومين موجّه لـ IP السيرفر.
2. اضبط `DOMAIN=your-domain.com` و`NEXT_PUBLIC_SITE_URL=https://your-domain.com` في `.env`.
3. شغّل المشروع مع بروفايل الـ proxy:
```bash
docker compose --profile proxy up -d --build
```
سيقوم Caddy بإصدار وتجديد شهادة Let's Encrypt تلقائياً وتوجيه الترافيك إلى `app:3000`.

### الخيار البديل: Nginx على السيرفر مباشرة
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```
ثم فعّل SSL عبر Certbot:
```bash
sudo certbot --nginx -d your-domain.com
```

---

## 3) الاستضافة على Coolify / Dokploy / Railway / Render (بـ Dockerfile فقط)

لو هتستضيف المشروع على منصة بتقرأ `Dockerfile` مباشرة ومعاها قاعدة بيانات خارجية (مثل Neon أو Supabase أو Postgres من المنصة):
1. اربط المستودع (Git Repo) وحدد Build Pack = **Dockerfile**.
2. أضف Build Args:
   - `NEXT_PUBLIC_SITE_URL=https://your-domain.com`
   - `NEXT_PUBLIC_API_BASE_URL=/api`
3. أضف Environment Variables:
   - `DATABASE_URL` و `DIRECT_URL`
   - `JWT_SECRET` و `SESSION_SECRET`
   - `AUTO_DB_PUSH=true` (اختياري لأول تشغيل لمزامنة الجداول تلقائياً)
   - متغيرات Google OAuth / Resend لو مستخدمة
4. اضبط Healthcheck Path على `/api/health` والمنفذ على `3000`.

---

## 4) أوامر مفيدة للإدارة والصيانة

### عرض السجلات (Logs)
```bash
docker compose logs -f app
```

### تحديث الموقع بعد رفع تعديلات جديدة (بدون فقدان البيانات)
```bash
git pull
docker compose up -d --build
```

### أخذ نسخة احتياطية (Backup) من قاعدة البيانات
```bash
docker compose exec db pg_dump -U smm_user smm_panel > backup_$(date +%F).sql
```

### استرجاع نسخة احتياطية (Restore)
```bash
cat backup_2026-12-17.sql | docker compose exec -T db psql -U smm_user -d smm_panel
```

### إيقاف المشروع
```bash
docker compose down
```
*(ملاحظة: لا تستخدم `-v` إلا لو عاوز تمسح قاعدة البيانات بالكامل)*
