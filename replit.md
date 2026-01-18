# Mubdea Tahsili Testing Platform (منصة مبدع التعليمية)

## Overview

An Arabic-language educational testing platform for Saudi Arabia's Tahsili (achievement) exams. The platform supports both Scientific and Literary tracks with comprehensive test building, question bank management, skills catalog browsing, and analytics for student performance tracking.

The application uses a standalone vanilla HTML/CSS/JS implementation in the public folder.

## User Preferences

Preferred communication style: Simple, everyday language.

---

## ذراع اختبارات التحصيلي - المواصفات الكاملة

### الهدف العام
بناء اختبارات تحصيلي (علمي/أدبي) بنمطين:
- **محاكاة رسمية**: وقت + أقسام مغلقة
- **تدريب مرن**: بدون وقت/مع وقت + مراجعة فورية

يدعم: إنشاء اختبار + حل + تصحيح + تحليل + خطة علاجية + تصدير

---

### التبويبات الرئيسية (8 تبويبات)

#### 1. لوحة التحكم (Builder)
**مدخلات البناء:**
- المسار: علمي / أدبي
- الصفوف: أول/ثاني/ثالث ثانوي مع نسب (20/30/50 افتراضيًا)
- المواد:
  - علمي: رياضيات، فيزياء، كيمياء، أحياء
  - أدبي: لغة عربية، دين، تاريخ، جغرافيا
- عدد الأسئلة الكلي + تقسيم الأقسام (مثلاً 5 أقسام)
- زمن كل قسم (افتراضي 25 دقيقة)
- توزيع مستويات التفكير (بلوم):
  - سهل (تذكر+فهم): 25%
  - متوسط (تطبيق): 55%
  - صعب (تحليل+استنتاج): 20%

**مخرجات البناء:**
- كائن اختبار ExamBlueprint جاهز
- قائمة الأسئلة مُرتبة حسب الأقسام + المادة + الصعوبة

#### 2. بنك الأسئلة (Question Bank)
**فلاتر:**
- مادة / موضوع / مهارة / صف / صعوبة / بلوم / نوع سؤال
- بحث نصي

**إدارة السؤال:**
- إضافة/تعديل/حذف
- وسوم: (تحصيلي-علمي/أدبي، مهارة، درس، وحدة)
- رفع رسم/صورة أو رسم SVG

#### 3. جلسة الاختبار (CBT Player)
**مكونات الشاشة:**
- رأس: اسم الاختبار + القسم + عداد وقت
- جسم: بطاقة السؤال (نص + خيارات)
- لوحة تنقل داخل القسم فقط (في المحاكاة)
- مؤشر التقدم + علامات "مُجاب/غير مُجاب"
- زر إنهاء القسم / إنهاء الاختبار

**قواعد المحاكاة:**
- منع الرجوع للقسم السابق (اختياري)
- قفل الوقت
- حفظ تلقائي للإجابات

#### 4. التصحيح والمراجعة (Review & Marking)
- في التدريب: إظهار التصحيح مباشرة أو بعد النهاية
- في المحاكاة: التصحيح بعد نهاية الاختبار

**عناصر المراجعة:**
- السؤال
- إجابة الطالب
- الإجابة الصحيحة
- شرح مبسط
- لماذا هذه صحيحة؟
- لماذا الخيارات الأخرى خاطئة؟
- مرجع: المهارة + بلوم + الصعوبة

#### 5. التحليل والتشخيص (Analytics)
**لوحات:**
- درجة عامة + توزيع المواد
- تحليل حسب: المادة / المهارة / مستوى التفكير (بلوم) / الصعوبة / الصف
- قائمة "أضعف 10 مهارات"
- مؤشر تحسن (لو اختبارات متعددة)

**التوزيعات الرسمية:**
- توزيع السنوات: أول ثانوي 20% | ثاني ثانوي 30% | ثالث ثانوي 50%
- توزيع الصعوبة: سهل 25% | متوسط 55% | صعب 20%

#### 6. الخطة العلاجية (Remedy)
لكل مهارة ضعيفة:
- سبب القصور (قائمة + مساحة ملاحظة)
- خطة علاجية جاهزة أو مولدة
- أنشطة: ورقة عمل/فيديو/تدريب
- موعد متابعة + اختبار قصير
- توليد "خطة أسبوعية" تلقائية

#### 7. التقارير والتصدير (Reports/Export)
**أنواع التصدير:**
- PDF تقرير طالب
- PDF تقرير فصل/مجموعة
- JSON (لدماغ مبدع)
- Word (اختياري)
- طباعة نموذج أسئلة A4

#### 8. الإعدادات (Settings)
- نمط: ليلي/نهاري
- لغة: عربي/إنجليزي
- سياسات المحاكاة (وقت/قفل/رجوع)
- إعدادات الرسم الهندسي

---

### عهد السؤال (Question Contract)

كل سؤال داخل المنصة يجب أن يتضمن:

```json
{
  "id": "MATH-001",
  "question_text": "نص السؤال",
  "question_type": "اختيار/صح-خطأ/إكمال/مسألة",
  "options": ["أ", "ب", "ج", "د"],
  "correct_answer": "أ",
  "explanation": "شرح مبسط للإجابة",
  "why_correct": "لماذا هذه الإجابة صحيحة",
  "why_others_wrong": {
    "ب": "سبب خطأ الخيار ب",
    "ج": "سبب خطأ الخيار ج",
    "د": "سبب خطأ الخيار د"
  },
  "skill_id": "SKILL-001",
  "subject": "رياضيات",
  "unit": "الوحدة",
  "lesson": "الدرس",
  "difficulty": "سهل/متوسط/صعب",
  "bloom_level": "تذكر/فهم/تطبيق/تحليل/تركيب/تقويم",
  "grade": "أول/ثاني/ثالث ثانوي",
  "svg_drawing": "رسم SVG (عند الحاجة)"
}
```

---

## System Architecture

### Frontend Architecture
- **React Application** (`client/`): Built with Vite, React 18, TypeScript, and TailwindCSS
  - Uses shadcn/ui component library with Radix UI primitives
  - Wouter for client-side routing
  - TanStack Query for server state management
  - Path aliases: `@/` for client/src, `@shared/` for shared folder

- **Static Application** (`public/`): Vanilla HTML/CSS/JS implementation
  - Self-contained single-page application
  - RTL (right-to-left) Arabic interface
  - Loads data from JSON files in `public/data/`
  - Uses localStorage for persistence

### Backend Architecture
- **Express 5** server with TypeScript
- RESTful API structure (routes prefixed with `/api`)
- Storage abstraction layer (`IStorage` interface) with in-memory implementation
- Vite dev server integration for development HMR

### Data Layer
- **Drizzle ORM** with PostgreSQL dialect
- Schema defined in `shared/schema.ts`
- Migrations output to `./migrations`
- Uses `drizzle-zod` for schema validation
- Current schema: basic users table with id, username, password

### Static Data Files
- `public/data/seed_questions.json`: Question bank with skill mappings
- `public/data/skills_catalog_tahsili_unified.json`: Hierarchical skills catalog organized by subject and domain

### Build System
- Development: `tsx` for TypeScript execution
- Production build: esbuild for server bundling, Vite for client
- Selective dependency bundling for optimized cold starts

## External Dependencies

### Database
- PostgreSQL (via DATABASE_URL environment variable)
- `connect-pg-simple` for session storage
- `pg` driver for database connections

### UI Framework
- TailwindCSS with custom theme configuration
- shadcn/ui components (new-york style)
- Radix UI primitives for accessible components
- Tajawal font for Arabic text rendering

### State Management
- TanStack Query for API data fetching
- React Hook Form with Zod resolvers for forms

### Development Tools
- Replit-specific plugins: runtime error overlay, cartographer, dev banner
- TypeScript with strict mode
- Path mapping for clean imports