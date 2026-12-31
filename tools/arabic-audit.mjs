#!/usr/bin/env node
/* عدّاد النص العامي والأخطاء الإملائية والنص الإنجليزي الظاهر — 0.36.247
   الاستخدام:
     node tools/arabic-audit.mjs               فحص الكود (نص ظاهر للمستخدم) — تقرير
     node tools/arabic-audit.mjs --render      فحص النص الظاهر فعليًا في الشاشات (كروم) — الأساس
     node tools/arabic-audit.mjs --render --role doctor
     node tools/arabic-audit.mjs --json        JSON
     node tools/arabic-audit.mjs --fix         يصلّح الكلمات الآمنة في الكود (بحدود كلمة عربية)
   exit code = عدد المواضع الظاهرة (0 = سليم)
   ملاحظة: النص اللي في تعليقات الكود مش محسوب — إحنا بنقيس اللي المستخدم بيشوفه. */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
/* 0.36.311: نصوص نسخة السيرفر اللي بتتحقن في العميل بقت داخل البوابة كمان */
const FILES = ['docs/nahhas/app.js', 'docs/nahhas/index.html', 'docs/nahhas/demo-seed.js', 'docs/nahhas/nh-local.js', 'docs/nahhas/whatsnew.js',
  'server-nahhas/build.mjs', 'server-nahhas/client/net.js', 'server-nahhas/server.js',
  /* 0.36.380: نسخة السيرفر المبنية نفسها — النصوص المحقونة كانت بتفلت من البوابة قبل كده */
  'server-nahhas/public/app.js'];

/* كلمات عامية مصرية → فصحى. القيم null = محتاجة إعادة صياغة يدوية (مش بتتصلح آليًا). */
const MAP = {
  /* 0.36.422: «فلترة/للفلترة» ظهرت في شاشة الفاتورة والبوابة ما كانتش بتشوفها */
  'فلترة':'تصفية','للفلترة':'للتصفية','يفلتر':'يُصفّي','بيفلتر':'يُصفّي',
  /* 0.36.313: جمع تكسير عامي · فعل بـ«بـ» للجمع · أسماء شائعة */
  'روشتة':'وصفة طبية','روشتات':'وصفات طبية','نتايج':'نتائج','قوايم':'قوائم','قايمة':'قائمة','قوايمها':'قوائمها','كهربا':'كهرباء',
  'اتسلّمت':'مُسلَّمة','اتسلّم':'استُلم','بتسحب':'تُسحب','بتتسحب':'تُسحب','بنطلع':'نُصدر',
  'هيخفي':'سيخفي','هيرجّع':'سيرجّع','هيخلي':'سيجعل','هيوضّح':'سيوضّح',
  'بنكتب':'نكتب','بنعمل':'ننفّذ','بندخل':'ندخل','بنقفل':'نُغلق','بنحسب':'نحسب','بنطبع':'نطبع',
  /* 0.36.310: اتـ+فعل ماضي · نفي بـ ـش · كلمات ملزوقة بحرف عطف */
  'بتاعت':'تابعة لـ','تاعتنا':'تابعة لنا',
  'اتغير':'تغيّر','اتغيرت':'تغيّرت','اتعرض':'عُرض','اتطلب':'طُلب',
  'اتقفل':'أُغلق','اتقفلت':'أُغلقت','اتسجل':'سُجّل','اتسجلت':'سُجّلت','اتضاف':'أُضيف','اتضافت':'أُضيفت',
  'اتصرف':'صُرف','اتصرفت':'صُرفت','اتحول':'حُوّل','اتحولت':'حُوّلت','اتشال':'أُزيل','اتشالت':'أُزيلت',
  'اتستلم':'استُلم','اتعتمد':'اعتُمد','اتعمل':'أُنشئ','اتعملت':'أُنشئت','اتفتح':'فُتح','اتفتحت':'فُتحت',
  'اتحدد':'حُدّد','اتحددتش':'لم تُحدَّد','اتحسب':'حُسب','اتحسبت':'حُسبت','اتلغى':'أُلغى','اتلغت':'أُلغيت',
  'اتظبط':'ضُبط','اتظبطت':'ضُبطت','اتكتب':'كُتب','اتحجز':'حُجز','اتحجزت':'حُجزت','اتنقل':'نُقل',
  'مينفعش':'لا يمكن','مافيش':'لا يوجد','ماحصلش':'لم يحدث','مايتعدلش':'لا يُعدَّل','متقفلش':'لا تُغلق',
  'مفيهوش':'لا يوجد فيه','مافيهوش':'لا يحتوي','مبيتغيرش':'لا يتغيّر','مبقاش':'لم يبقَ','مايقدرش':'لا يستطيع',
  'مقدرتش':'لم أستطع','متكتبش':'لا تُكتب','مبيبقاش':'لا يبقى','مبيتكتبش':'لا يُكتب','متتأثرش':'لا تتأثر',
  'متظلمش':'لا تظلم','مالوش':'ليس له','ملوش':'ليس له','ملهاش':'ليس لها','مالهمش':'ليس لهم','مالهاش':'ليس لها','ليها':'لها','ليهم':'لهم',
  'ومفيش':'ولا يوجد','ومش':'وغير','وده':'وهذا','ودي':'وهذه','وكمان':'وأيضًا','وبرضه':'وأيضًا','وبقى':'وأصبح',
  'ولسه':'ولم يزل','وحاجة':'وشيء','وبعدين':'ثم','وفيه':'ويوجد فيه','كارتة':'بطاقة','بره':'خارج','جوه':'داخل',
  /* 0.36.308: فئات كاملة كانت بره القاموس — تتـ + فعل · أوامر عامية · كلمات فلوس/حاجات */
  'تتكتب':'تُكتب','تتعدل':'تُعدَّل','تتحفظ':'تُحفظ','تتحسب':'تُحسب','تترحل':'تُرحَّل',
  'تتشال':'تُزال','تتقفل':'تُغلق','تتسجل':'تُسجَّل','فلوس':'أموال','حاجات':'أشياء',
  'سيبه':'اتركه','سيبها':'اتركها','سيبهم':'اتركهم','هاته':'أحضره','خليه':'اجعله','اعمله':'أنشئه',
  'واخد':'آخذ','لاء':'لا','خد':'خُذ','خُد':'خُذ',
  'هيتسجل':'يُسجَّل','هيتوقف':'سيتوقف','هيتحسب':'يُحسب','هيتضاف':'سيُضاف','هيتخصم':'سيُخصم',
  'هيتلغى':'سيُلغى','هيتلغي':'سيُلغى','هتتلغي':'ستُلغى','هتتقفل':'ستُغلق','هتتضاف':'ستُضاف',
  'بتنتهي':'تنتهي','بيسري':'يسري','بيحمّل':'يحمل','بنجهّز':'جارٍ التجهيز','بيعيد':'يعيد',
  'هتمسح':'ستُمسح','بيحضر':'يحضر','بيشتغل':'يعمل','بيحدد':'يحدد','بتتقفل':'تُغلق','بيشمل':'يشمل',
  'بيتطلب':'يتطلب','بيخلي':'يجعل','بيستخدم':'يستخدم','بتتأثرش':'لا تتأثر','بيقوم':'يقوم','بالإيد':'يدويًا',
  /* 0.36.304: صيغ الأفعال اللي فاتت القايمة وظهرت على الإعدادات والصيدلية والمعمل */
  'بيتعمل':'يتم','بتتعمل':'تُنفَّذ','بيتعرف':'يُعرَف','بتتعرف':'تُعرَّف','بتتعرّف':'تُعرَّف',
  'بيتظبط':'يُضبط','بتتظبط':'تُضبط','اتظبطت':'ضُبطت','بيتكتب':'يُكتب','بتتكتب':'تُكتب',
  'بيتشال':'يُزال','بتتشال':'تُزال','بيعرض':'يعرض','بتعرض':'تعرض','بينقل':'ينقل','بتنقل':'تنقل',
  'بيحصّلوا':'يُحصّلون','بيحصلوا':'يحصلون','بيها':'بها','بيه':'به','إحنا':'نحن',
  'هتكون':'ستكون','هيظهر':'سيظهر','هيتعمل':'سيُنفَّذ','هتطبع':'ستُطبع','هتيجي':'ستأتي','هيجي':'يأتي',
  'هيروح':'سيذهب','بياخد':'يأخذ','بيدخل':'يدخل','بيخرج':'يخرج','بيجي':'يأتي','بقاله':'منذ',
  'رجّع':'استعادة','حوّل':'تحويل','هرجعها':'ستُستعاد','هنضيف':'ستُضاف','اتحفظت':'حُفظت','اتحذف':'حُذف','اتحذفت':'حُذفت','اتمسح':'حُذف','اتعدل':'عُدّل','اتعدلت':'عُدّلت','اتسلم':'استُلم','اختاروا':'اختر','اختاري':'اختر','اختارو':'اختر','هاتوا':'أحضروا','هاتي':'أحضري','اتسلمت':'استُلمت','اتحفظ':'حُفظ','اتحفظت':'حُفظت','اتمسحت':'حُذفت','اتقفلت':'أُغلقت',
  'بيتصرف':'يُصرف','بتتصرف':'تُصرف','هيتصرف':'سيُصرف','بيتوزع':'يُوزَّع','بيتحول':'يُحوَّل',

  /* 0.36.411: كلمات فاتت البوابة وظهرت فعليًا في الشاشات (بلاغ محمد) + عائلة كاملة حولها */
  'بتتمسح':'تُحذف','بيتمسح':'يُحذف','هيتمسح':'سيُحذف','تتمسح':'تُحذف','يتمسح':'يُحذف','هتمسح':'ستُحذف',
  'تتكتبش':'لا تُكتب','متكتبش':'لا تُكتب','ما تتكتبش':'لا تُكتب','بتتكتب':'تُكتب','مابتتكتبش':'لا تُكتب',
  'مشتغلة':'قيد التشغيل','مشتغل':'قيد التشغيل','شغّالة':'قيد التشغيل','بيشتغل':'يعمل','بتشتغل':'تعمل',
  'لوجو':'شعار','اللوجو':'الشعار','ديمو':'تجريبي','الديمو':'التجريبي','ديموھ':'تجريبي',
  'بتتحذف':'تُحذف','بيتحفظ':'يُحفظ','مابيتحفظش':'لا يُحفظ','مابتنفعش':'لا تصلح','بتنفع':'تصلح',
  'بتخلص':'تنتهي','بيخلص':'ينتهي','بتوصل':'تصل','بيوصل':'يصل','بتظهر':'تظهر','بتفتح':'تُفتح','بيفتح':'يفتح',
  'بتقفل':'تُغلق','بيقفل':'يُغلق','بتضيف':'تضيف','بيضيف':'يضيف','بتشيل':'تُزيل','بيشيل':'يُزيل',
  'بتدخل':'تدخل','بتخرج':'تخرج','بترجع':'ترجع','بيرجع':'يرجع','بتستلم':'تستلم','بيستلم':'يستلم',
  'ماتتكتبش':'لا تُكتب','ماتتحفظش':'لا تُحفظ','ماتتشالش':'لا تُزال','ماتتقفلش':'لا تُغلق','ماتتمسحش':'لا تُحذف',
  'حابب':'أرغب','حابّة':'أرغب','عايزينها':'نريدها','بتاعتنا':'الخاصة بنا','بتاعنا':'الخاص بنا','بتاعته':'الخاص به',
  'لسه':'لم يزل','دلوقت':'الآن','اللي': 'التي','دول': 'هؤلاء','كده': 'كذلك','مفيش': 'لا يوجد',
  'بيسأل':'يسأل','بيحاول':'يحاول','بيحصل':'يحدث','بيتكلم':'يتحدث','بيشرح':'يشرح','بيفكر':'يفكر',
  'زرار':'زر','الشاشة دي':'هذه الشاشة','الصفحة دي':'هذه الصفحة','الحالة دي':'هذه الحالة',
  'العملية دي':'هذه العملية','الحركة دي':'هذه الحركة','الفترة دي':'هذه الفترة','المدة دي':'هذه المدة','النسخة دي':'هذه النسخة',
  'بيانات وهمية':'بيانات تجريبية','نسخة تجريبية للعرض':'نسخة تجريبية للعرض',
  /* 0.36.431: حارس آثار الاستبدال — كلمة داخل كلمة (مثل «شاشات» صارت «شامحادثات») أسوأ من العامية نفسها */
  /* 0.36.430: كلمات من تقييم محمد على الهاتف — الفحص كان يقول صفر وهي موجودة */
  'ما تُقبل': 'لا تُقبل', 'أوتوماتيك': 'تلقائي', 'اوتوماتيك': 'تلقائي', 'أوتوماتيكي': 'تلقائي',
  'الشات': 'المحادثات', 'شات': 'محادثات', 'السيرفر': 'الخادم', 'سيرفر': 'خادم',
  'لازم': 'يجب', 'تاب': 'تبويب', 'لحد ما': 'إلى أن', 'اتحصّل': 'حُصِّل', 'يتكتب': 'يُكتب', 'هتنتهي': 'ستنتهي', 'ناقصهم': 'ينقصهم', 'هتتكتب': 'ستُكتب', 'بيتكتب': 'يُكتب', 'لحد': 'إلى', 'علشان كده': 'لذلك', 'عشان كده': 'لذلك',
  /* 0.36.276: كلمات من تقييم 7.7 — لازم الأداة تمسكها */
  'بيسأل': 'يسأل', 'بيترفض': 'يُرفض', 'بتترفض': 'تُرفض', 'بيتطبق': 'يُطبَّق', 'بتتعمد': 'تُعتمد',
  'بيمشي': 'يمر', 'بيقف': 'يتوقف', 'دوّر': 'ابحث', 'رسايل': 'رسائل', 'شغال': 'يعمل', 'شغالة': 'سارية',
  'التانية': 'الثانية', 'لم اتدفعش': 'لم يُسدَّد', 'لا يانات': 'لا تحتوي بيانات', 'بيظهر': 'يظهر',
  'بيتسجل': 'يُسجَّل', 'بيتحسب': 'يُحسب', 'هيتحفظ': 'سيُحفظ', 'مش هي': 'لن',
  'اللي': 'التي', 'ده': 'هذا', 'دي': 'هذه', 'دول': 'هؤلاء', 'لسه': 'لم يزل', 'بقى': 'أصبح',
  'مفيش': 'لا يوجد', 'كده': 'كذلك', 'دلوقتي': 'الآن', 'النهاردة': 'اليوم', 'بكرة': 'غدًا',
  'حاجة': 'شيء', 'بتاع': 'الخاص بـ', 'دوس': 'اضغط', 'عشان': 'لأن', 'ليه': 'لماذا', 'فين': 'أين',
  'كام': 'كم', 'مستني': 'في الانتظار', 'مستنيين': 'في الانتظار', 'مستنية': 'معلّقة', 'جاي': 'قادم',
  'برضه': 'أيضًا', 'طيب': 'حسنًا', 'خلاص': 'انتهى', 'كمان': 'أيضًا', 'ازاي': 'كيف', 'أهو': 'ها هو',
  'مش متحفظ': 'غير محفوظ', 'مش مشفّر': 'غير مشفّر', 'مش شغال': 'لا يعمل', 'مش موجود': 'غير موجود',
  'مش مسموح': 'غير مسموح', 'مش داخل': 'غير مشمول', 'مش داخلة': 'غير مشمولة', 'مش منطقي': 'غير منطقي',
  'مش قادر': 'لا أستطيع', 'مش عارف': 'لا أعرف', 'مش كافي': 'غير كافٍ', 'مش كفاية': 'غير كافٍ',
  'مش متوصل': 'غير متصل', 'مش مفيد': 'غير مفيد', 'مش ساري': 'غير ساري', 'مش معروف': 'غير معروف',
  'منشان': 'لأجل', 'إيه': 'ما', 'زي': 'مثل', 'عايز': 'أريد', 'عايزة': 'أريد', 'عاوز': 'أريد',
  'محتاج': 'بحاجة', 'محتاجة': 'بحاجة', 'هيعمل': 'سيعمل', 'هتبقى': 'ستكون', 'هيبقى': 'سيكون',
  'بتتحفظ': 'تُحفظ', 'بيحصل': 'يحدث', 'بيعمل': 'يعمل', 'بتعمل': 'تعمل', 'بتحصل': 'تحدث',
  'خلي': 'اجعل', 'خليها': 'اجعلها', 'خليه': 'اجعله', 'اعمل': 'أنشئ', 'جوه': 'داخل', 'برة': 'خارج',
  'أكتر': 'أكثر', 'عايزين': 'نريد', 'متحفظش': 'لا يُحفظ', 'اتحفظ': 'حُفظ', 'اتلغى': 'أُلغي',
  'اتعمل': 'أُنشئ', 'اتشال': 'أُزيل', 'اتسجل': 'سُجّل', 'اتحسب': 'حُسب', 'اتفتح': 'فُتح',
  'اتبعت': 'أُرسل', 'اتظبط': 'ضُبط', 'بتبقى': 'تكون', 'بيقى': 'يكون', 'بتاعك': 'الخاص بك',
  'بتاعته': 'الخاص به', 'بتاعتها': 'الخاص بها', 'امبارح': 'أمس', 'دلوقت': 'الآن',
  'على طول': 'مباشرة', 'يلا': 'هيا', 'استنى': 'انتظر', 'استنوا': 'انتظروا', 'وريّني': 'أرني',
  'قولي': 'أخبرني', 'مش': null, 'بس': 'فقط', 'أوي': null, 'قوي': null, 'شوية': null,
  'بعدين': null, 'خليها كده': null,
  /* 0.36.269: كلمات ظهرت على الشاشات وعدّت الأداة قبل كده */
  'قربت': 'قاربت', 'قربت تخلص': 'قاربت على النفاد', 'هيتصرف': 'سيُصرف', 'الجاي': 'التالي',
  'تتصحح': 'تُصحَّح', 'التانية': 'الأخرى', /* 'من غير' فصحى سليمة — مش عامية */ 'كتير': 'كثير', 'خلصوا': 'انتهوا',
  'الذي فوق': 'المذكورة أعلاه', 'الذي هيتصرف': 'الذي سيُصرف', 'بيتحفظ': 'يُحفظ', 'بيتنسخ': 'يُنسخ',
  'بيتسجل': 'يُسجَّل', 'بيتم': 'يتم', 'بيظهر': 'يظهر', 'بيوقف': 'يتوقف', 'بيتحدد': 'يُحدَّد'
};

/* أخطاء إملائية شائعة → الصواب */
const SPELL = {
  'إنشاء الله': 'إن شاء الله', 'انشاء الله': 'إن شاء الله', 'إنشالله': 'إن شاء الله',
  'ماشاء الله': 'ما شاء الله', 'مشاء الله': 'ما شاء الله',
  'لاكن': 'لكن', 'هاذا': 'هذا', 'هاذه': 'هذه', 'هذة': 'هذه', 'الذى': 'الذي', 'التى': 'التي',
  'اللذي': 'الذي', 'اللذين': 'الذين', 'إسم': 'اسم', 'الإسم': 'الاسم', 'إبن': 'ابن',
  'إثنان': 'اثنان', 'إثنين': 'اثنين', 'إستخدام': 'استخدام', 'أنشاء': 'إنشاء',
  'مسؤل': 'مسؤول', 'مسئول': 'مسؤول', 'مسئولية': 'مسؤولية', 'المسئولية': 'المسؤولية',
  'شئ': 'شيء', 'بشئ': 'بشيء', 'إنتظار': 'انتظار', 'أنتظار': 'انتظار',
  'إجمالى': 'إجمالي', 'متبقى': 'متبقي', 'المستشفي': 'المستشفى', 'مستشفي': 'مستشفى',
  'ذالك': 'ذلك', 'فتره': 'فترة', 'مره': 'مرة', 'المره': 'المرة'
};

/* نص إنجليزي مسموح (مصطلحات فنية/أرقام مستندات) — أي حاجة تانية = مخالفة */
/* 0.36.411: أسماء حسابات المستخدمين (مُعرّفات لا نص واجهة) — كانت بتتعلّم كإنجليزي في شاشة الموظفين */
const ALLOW_EN = ['admin','user','purch','hr','quality','maint','claims','cashier','finance','lab','radiology',
  'pharmacy','doctor','nurse','nurse_mgr','reception','reception1','reception2','store','doc1','lab1','store1',
  'IP', 'A4', 'PDF', 'Excel', 'Word', 'WhatsApp', 'USB', 'LAN', 'PIN', 'OK', 'ID',
  'HMIS', 'GAMA', 'SOLUTIONS', 'SQLite', 'Windows', 'Android', 'iOS', 'QR', 'MB', 'DR', 'INV', 'RCP',
  'PO', 'SUB', 'CT', 'EMP', 'EGP', 'MR', 'HR', 'KPI', 'T', 'AM', 'PM', 'HTTP', 'API', 'GB', 'KB', 'pr',
  /* مصطلحات فنية/أسماء أجهزة ومنصات — مش نص واجهة متروك بدون ترجمة */
  'CSV', 'TXT', 'JSON', 'XML', 'ZIP', 'DOCX', 'XLSX', 'SQL', 'HTML', 'CSS', 'JS', 'URL', 'UUID',
  'Linux', 'Chrome', 'Firefox', 'Edge', 'Windows', 'ZKTeco', 'iclock', 'ADMS', 'Cloud', 'Server',
  'Echo', 'EKG', 'ECG', 'ICU', 'NICU', 'CSSD', 'ADMS', 'WHO', 'GitHub', 'Pages', 'localhost',
  'EL', 'NAHAS', 'SPECIALIZED', 'HOSPITAL', 'Cairo', 'Tajawal', 'Almarai', 'Plex', 'IBM',
  /* مفاتيح كيبورد ومسارات أجهزة وتعليمات برامج خارجية */
  'Enter', 'Esc', 'Ctrl', 'Shift', 'cdata', 'File', 'Save', 'As',
  /* أسماء دخول (بيانات مستخدمين مش نص واجهة) */
  'admin', 'cashier', 'doctor', 'finance', 'lab', 'nurse', 'pharmacy', 'radiology',
  'reception', 'reception1', 'reception2', 'manager', 'hr', 'maint', 'claims', 'quality',
  /* أسماء أدوية/أصناف تجريبية — أسماء أعلام مش نص واجهة */
  'paracetamol', 'Panadol', 'Augmentin', 'Cataflam', 'Concor', 'Glucophage'];

/* 0.36.314: جذوع عامية ملزوقة بحرف أو ضمير — الفحص القديم كان بيفوتها.
   كل جذع هنا مفيش ليه مقابل فصحى سليم، عشان ما نعلّمش على «بحاجة»/«حوّلها». */
const ATT = {
  'اختاروا':'اختر','اختاري':'اختر','هاتوا':'أحضروا','هاتي':'أحضري',
  'اتحذفت':'حُذفت','اتمسح':'حُذف','اتعدل':'عُدّل','اتعدلت':'عُدّلت','اتسلم':'استُلم','اختاروا':'اختر','اختاري':'اختر','اختارو':'اختر','هاتوا':'أحضروا','هاتي':'أحضري','اتسلمت':'استُلمت','اتحفظ':'حُفظ','اتحفظت':'حُفظت','اتمسحت':'حُذفت','اتقفلت':'أُغلقت','اتعدلوا':'عُدّلت',
  'روشتات':'وصفات','روشتة':'وصفة','نتايج':'نتائج','قوايم':'قوائم','قايمة':'قائمة','قوايمها':'قوائمها','كهربا':'كهرباء',
  'دواويب':'أدوية','خزايم':'خزائن','مقايس':'مقاييس','رسايل':'رسائل','فلوس':'أموال',
  'بتاعت':'تابعة لـ','تاعتنا':'تابعة لنا','اتسلّمت':'مُسلَّمة','اتسلّم':'استُلم',
  'بتسحب':'تُسحب','بتتسحب':'تُسحب','بتتحسب':'تُحسب','بنطلع':'نُصدر','بنكتب':'نكتب',
  'بنعمل':'ننفّذ','بندخل':'ندخل','بنقفل':'نُغلق','بنحسب':'نحسب','بنطبع':'نطبع',
  'بنسجل':'نسجّل','بندفع':'ندفع','بنصرف':'نُصرف','بيخرج':'يخرج','الشغالة':'العاملة',
  /* 0.36.411: أفعال «بـ/تـ» بصيغها المسبوقة بحرف عطف — كانت بتفلت من حدود الكلمة */
  'بتتمسح':'تُحذف','تتمسح':'تُحذف','بيتمسح':'يُحذف','يتمسح':'يُحذف','هيتمسح':'سيُحذف',
  'بتتكتب':'تُكتب','تتكتب':'تُكتب','بتتحفظ':'تُحفظ','بتتشال':'تُزال','بيتشال':'يُزال',
  'مشتغلة':'قيد التشغيل','مشتغل':'قيد التشغيل','بتشتغل':'تعمل','بيشتغل':'يعمل',
  'لوجو':'شعار','ديمو':'تجريبي','زرار':'زر',
  /* 0.36.415: كلمات عامية ظهرت على الشاشات في مراجعة محمد */
  'ظبّط':'اضبط','ظبط':'اضبط','من فوق':'من الأعلى','بالغلط':'بالخطأ','غلط':'غير صحيح',
  'تحجزش':'تحجز','حجزش':'حجز','بتاع':'الخاص','بتاعة':'الخاصة','بتوع':'الخاصة بـ',
  /* 0.36.416: نصوص البانرات والتلميحات المولّدة وقت التشغيل (كانت بتفلت من البوابة) */
  'اتغيّرت':'تغيّرت','اتغيرت':'تغيّرت','اتزحوا':'أُزيحت','اتزاحوا':'أُزيحت','عليه ب':'المستحق عليه ب',
  /* 0.36.417: عامية في التلميحات والرسائل المولّدة وقت التشغيل */
  'مفيش':'لا يوجد','لسه مفيش':'لا يوجد بعد','لسه':'لم يزل','على طول':'فورًا','ما تحتاج':'لا تحتاج',
};
const TOKENS = Object.keys(MAP).sort((a, b) => b.length - a.length);
const SPELLS = Object.keys(SPELL).sort((a, b) => b.length - a.length);
const AR = '\\u0621-\\u064A\\u0640';
const reFor = (t) => new RegExp('(?<![' + AR + '])' + t + '(?![' + AR + '])', 'g');
const FIXABLE = TOKENS.filter((t) => MAP[t]);

const args = new Set(process.argv.slice(2));
const doFix = args.has('--fix');
const asJson = args.has('--json');
const RENDER = args.has('--render');
const ROLE = (() => { const i = process.argv.indexOf('--role'); return i > 0 ? process.argv[i + 1] : ''; })();
const ROUTES_ONLY = (() => { const a = process.argv.find((x) => x.startsWith('--routes=')); return a ? a.split('=')[1].split(',') : null; })();

function scan(file) {
  const abs = path.join(ROOT, file);
  const lines = fs.readFileSync(abs, 'utf8').split('\n');
  const hits = [];
  let fn = '(خارج الدوال)';
  const out = [];
  let inBlock = false;   /* 0.36.248: تتبّع تعليقات الكتلة اللي بتكمل على أكتر من سطر */
  lines.forEach((line, i) => {
    const wasBlock = inBlock;
    { const o = line.lastIndexOf('/*'), c = line.lastIndexOf('*/');
      if (o >= 0 && (c < 0 || c < o)) inBlock = true;
      else if (c >= 0 && (o < 0 || c > o)) inBlock = false; }
    const mFn = /function\s+([A-Za-z_$][\w$]*)\s*\(/.exec(line);
    if (mFn) fn = mFn[1];
    const mRoute = /route\s*===?\s*'([^']+)'/.exec(line);
    if (mRoute) fn = fn + ' / ' + mRoute[1];
    let newLine = line;
    let touched = false;
    const isCompare = /===|!==|\bcase\s|\.indexOf\(/.test(line);
    const scanList = (toks, map, kind) => {
      for (const t of toks) {
        const re = reFor(t);
        const count = (line.match(re) || []).length;
        if (!count) continue;
        const pos = line.search(re);
        const openC = line.lastIndexOf('/*', pos);
        const closeC = line.lastIndexOf('*/', pos);
        /* 0.36.291: سطر عليه sc-ok = قائمة كلمات الفحص نفسها (مش نص واجهة) */
        const isComment = wasBlock || inBlock || /sc-ok/.test(line) || /^\s*(\/\*|\*|\/\/)/.test(line) || (openC >= 0 && openC > closeC) || /\*\/\s*$/.test(line);
        hits.push({ file, line: i + 1, screen: fn, kind, token: t, comment: isComment, text: line.trim().slice(0, 120) });
        /* 0.36.411: ممنوع التصليح الآلي داخل تعليق أو سطر sc-ok — كان بيخرّب قائمة كلمات الفحص نفسها (sc2) */
        if (doFix && map[t] && !isCompare && !isComment) { newLine = newLine.replace(re, map[t]); touched = true; }
      }
    };
    scanList(TOKENS, MAP, 'عامية');
    /* 0.36.314: الكلمة الملزوقة بحرف عطف/«ال»/ضمير كانت بتفوت البوابة
       («وقوايمها»، «والروشتات») لأن حدود الكلمة العربية بتمنع المطابقة.
       بنستخدم جذوع محددة (جمع تكسير عامي وفعل بـ«بـ») — مش كل القاموس —
       عشان ما نعلّمش على فصحى سليمة زي «بحاجة» و«حوّلها». */
    for (const stem of Object.keys(ATT)) {
      const reL = new RegExp('(?<![' + AR + '])(?:(?:وال|بال|فال|كال|لل|ال|و|ف|ب|ل|ك))?' + stem + '(?:(?:هما|ها|هم|هن|ه|ات|ين|ون|نا))?(?![' + AR + '])', 'g');
      const found = (line.match(reL) || []).filter((x) => x !== stem);
      if (!found.length) continue;
      const pos = line.search(reL);
      const openC = line.lastIndexOf('/*', pos);
      const closeC = line.lastIndexOf('*/', pos);
      const isComment = wasBlock || inBlock || /sc-ok/.test(line) || /^\s*(\/\*|\*|\/\/)/.test(line) || (openC >= 0 && openC > closeC) || /\*\/\s*$/.test(line);
      hits.push({ file, line: i + 1, screen: fn, kind: 'عامية (ملزوقة)', token: found[0], comment: isComment, text: line.trim().slice(0, 120) });
      if (doFix && ATT[stem] && !isCompare && !isComment) { newLine = newLine.replace(reL, (m) => (m === stem ? m : m.replace(stem, ATT[stem]))); touched = true; }
    }
    scanList(SPELLS, SPELL, 'إملاء');
    out.push(touched ? newLine : line);
  });
  return { hits, out };
}

/* ---------- فحص النص الظاهر فعليًا ---------- */
async function renderScan() {
  const { openApp, sleep } = await import('./lib/harness.mjs');
  const appSrc = fs.readFileSync(path.join(ROOT, 'docs/nahhas/app.js'), 'utf8');
  const routes = new Set();
  for (const m of appSrc.matchAll(/route\s*===\s*'([^']+)'/g)) routes.add(m[1]);
  for (const m of appSrc.matchAll(/route\.indexOf\('([^']+)'\)\s*===\s*0/g)) routes.add(m[1] + '1');
  for (const m of appSrc.matchAll(/route\.startsWith\('([^']+)'\)/g)) routes.add(m[1] + '1');
  for (const m of appSrc.matchAll(/\/\^([a-z]+)-/g)) routes.add(m[1] + '-1');
  const tabs = /const TABS\s*=\s*\{([\s\S]*?)\n\};/.exec(appSrc);
  if (tabs) for (const m of tabs[1].matchAll(/([A-Za-z_$][\w$]*)\s*:/g)) routes.add(m[1]);
  const list = [...routes].sort();
  const USERS = { admin: 'admin', doctor: 'doctor', radiology: 'radiology', lab: 'lab', nurse: 'nurse', nurse_mgr: 'nurse_mgr',
    pharmacist: 'pharmacy', cashier: 'cashier', finance: 'finance', reception: 'reception1', purch: 'purch', hr: 'hr',
    quality: 'quality', maint: 'maint', claims: 'claims', user: 'user' };
  /* 0.36.269: كل الأدوار اللي في البذرة — الأداة كانت بتفحص 5 بس */
  const roles = ROLE ? [ROLE] : ['admin', 'doctor', 'radiology', 'lab', 'cashier', 'finance', 'nurse',
    'nurse_mgr', 'pharmacist', 'reception', 'purch', 'hr', 'quality', 'maint', 'claims', 'user'];
  const app = await openApp({ root: path.join(ROOT, 'docs/nahhas'), demoFile: path.join(ROOT, 'docs/nahhas/demo-data.js') });
  const hits = [];
  const latin = {};
  /* 0.36.249: جرد كامل — كل دور · كل مسار · عدد الكلمات اللي اتقرت · عدد اللي اتلقط
     + هاش للكوربس النصي عشان أي حد يقارن بين نسختين */
  const inventory = {};
  const corpus = [];
  const TEXTS = (() => { const i = process.argv.indexOf('--texts'); return i > 0 ? process.argv[i + 1] : ''; })();
  if (TEXTS) { try { fs.mkdirSync(TEXTS, { recursive: true }); } catch (e) { } }
  const crypto = await import('node:crypto');
  try {
    for (const role of roles) {
      await app.seed(USERS[role] || role);
      await app.nav('today');
      await sleep(1200);
      let walk = role === 'admin' ? list : list.filter((r) => ['today', 'orders', 'rad', 'lab', 'patients', 'queue', 'invoices', 'pharmacy', 'stock', 'nursing', 'inpatient', 'accounts', 'reception', 'reports', 'board', 'ct', 'shield'].includes(r));
      if (ROUTES_ONLY) walk = walk.filter((r) => ROUTES_ONLY.includes(r));
      for (const r of walk) {
        await app.hash(r);
        await sleep(r === 'today' || r === 'ct' ? 700 : 300);
        let txt = '';
        /* 0.36.253: مش النص الظاهر بس — كمان placeholder/title/aria-label/alt،
           وكل عنصر نصي صغير (hint/desc/small) حتى لو مش باين في innerText */
        try {
          txt = await app.ev("(function(){const a=document.body;let t=a.innerText||'';"
            + "const at=[...document.querySelectorAll('[placeholder],[title],[aria-label],[alt]')].map(e=>[e.getAttribute('placeholder'),e.getAttribute('title'),e.getAttribute('aria-label'),e.getAttribute('alt')].filter(Boolean).join(' ')).join(' ');"
            + "const sm=[...document.querySelectorAll('small,.hint,.desc,.sub,.muted,[data-l]')].map(e=>e.textContent||'').join(' ');"
            + "return t+' '+at+' '+sm})()");
        } catch (e) { continue; }
        if (!txt) continue;
        /* صفحة «الصفحة غير موجودة» بتطبع اسم المسار الوهمي — ده مش نص واجهة */
        if (txt.indexOf('الصفحة غير موجودة') >= 0) continue;
        const flat = txt.replace(/\s+/g, ' ');
        const words = (flat.match(/[^\s]+/g) || []).length;
        const row = { route: r, chars: flat.length, words, hits: 0 };
        (inventory[role] = inventory[role] || []).push(row);
        corpus.push(role + '/' + r + ':' + flat);
        if (TEXTS) { try { fs.writeFileSync(path.join(TEXTS, role + '__' + r.replace(/[^\w-]/g, '_') + '.txt'), flat + '\n'); } catch (e) { } }
        for (const t of TOKENS) {
          if (!MAP[t]) continue;
          const re = reFor(t);
          const m = re.exec(flat);
          if (m) { hits.push({ kind: 'عامية', token: t, route: r, role, ctx: flat.slice(Math.max(0, m.index - 40), m.index + 40) }); row.hits++; }
        }
        for (const t of SPELLS) {
          const re = reFor(t);
          const m = re.exec(flat);
          if (m) { hits.push({ kind: 'إملاء', token: t, route: r, role, ctx: flat.slice(Math.max(0, m.index - 40), m.index + 40) }); row.hits++; }
        }
        for (const w of flat.match(/[A-Za-z][A-Za-z0-9._-]{1,}/g) || []) {
          const base = w.replace(/[._-].*$/, '');
          if (ALLOW_EN.includes(w) || ALLOW_EN.includes(base)) continue;
          if (/^[A-Z]{2,5}-?\d+$/.test(w)) continue;          /* أرقام مستندات INV-3243 */
          if (/^T\d{2}$/.test(w)) continue;                    /* ساعات T10 */
          if (/^[A-Za-z]\d+$/.test(w)) continue;               /* أكواد مختصرة */
          if (/^[A-Z0-9-]+$/.test(w)) continue;                 /* اختصارات/أكواد: CSSD · CBC · ADMIN-PC */
          if (/\d/.test(w)) continue;                           /* أي كلمة فيها رقم = كود مش نص */
          if (/^x+$/i.test(w) || /x{3,}/i.test(w)) continue;     /* أقنعة نماذج: 01xxxxxxxxx */
          latin[w] = (latin[w] || 0) + 1;
          if (latin[w] <= 3) { hits.push({ kind: 'إنجليزي', token: w, route: r, role, ctx: flat.slice(Math.max(0, flat.indexOf(w) - 40), flat.indexOf(w) + 40) }); row.hits++; }
        }
      }
    }
  } finally { app.close(); }
  const totals = Object.values(inventory).reduce((a, arr) => ({ routes: a.routes + arr.length, words: a.words + arr.reduce((x, y) => x + y.words, 0), chars: a.chars + arr.reduce((x, y) => x + y.chars, 0) }), { routes: 0, words: 0, chars: 0 });
  const hash = crypto.createHash('sha1').update(corpus.join('\n')).digest('hex');
  return { hits, latin, inventory, totals, hash };
}

const results = [];
let all = [];
if (!RENDER) {
  for (const f of FILES) {
    const { hits, out } = scan(f);
    all = all.concat(hits);
    if (doFix) {
      const abs = path.join(ROOT, f);
      const before = fs.readFileSync(abs, 'utf8');
      const after = out.join('\n');
      if (after !== before) fs.writeFileSync(abs, after);
      results.push({ file: f, fixed: after !== before });
    }
  }
  if (doFix) {
    all = [];
    for (const f of FILES) all = all.concat(scan(f).hits);
    const vis0 = all.filter((h) => !h.comment);
    console.log('اتصلح: ' + results.filter((r) => r.fixed).map((r) => r.file).join(' · '));
    console.log('المتبقي الظاهر: ' + vis0.length + ' · في التعليقات: ' + (all.length - vis0.length));
    const byTok = {}; vis0.forEach((h) => { byTok[h.token] = (byTok[h.token] || 0) + 1; });
    if (vis0.length) console.log('  ' + Object.entries(byTok).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(' · '));
    process.exit(vis0.length);
  }
  /* 0.36.253: نصوص المنبثقات والتوستات ورسائل التحقق — بند مستقل في التقرير عشان تبان مغطّاة */
  const DIALOG = /(?:toast|warn|alert|confirm|nhConfirm|prompt2|promptSel|SA\(\)\.fire)\s*\(/;
  const dialogHits = all.filter((h) => !h.comment && DIALOG.test(h.text));
  const vis = all.filter((h) => !h.comment);
  const byTok = {}; vis.forEach((h) => { byTok[h.kind + ':' + h.token] = (byTok[h.kind + ':' + h.token] || 0) + 1; });
  if (asJson) console.log(JSON.stringify({ total_visible: vis.length, total_all: all.length, byToken: byTok, hits: vis }, null, 1));
  else {
    console.log('نص ظاهر مخالف في الكود: ' + vis.length + ' موضع (و' + (all.length - vis.length) + ' في تعليقات الكود)');
    if (vis.length) console.log('  بالكلمة: ' + Object.entries(byTok).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' = ' + v).join(' · '));
    vis.slice(0, 30).forEach((h) => console.log('  ' + h.file + ':' + h.line + ' — ' + h.screen + ' — [' + h.kind + '] ' + h.token + ' — ' + h.text));
  }
  process.exit(vis.length);
}

const { hits, latin, inventory, totals, hash } = await renderScan();
if (asJson) console.log(JSON.stringify({ visible: hits.length, totals, corpus_sha1: hash, roles: Object.fromEntries(Object.entries(inventory).map(([k, v]) => [k, v.length])), inventory, hits, latin: Object.entries(latin).sort((a, b) => b[1] - a[1]).slice(0, 60) }, null, 1));
else {
  console.log('النص الظاهر المخالف على الشاشات: ' + hits.length + ' موضع');
  console.log('الجرد: ' + totals.routes + ' شاشة · ' + totals.words + ' كلمة اتقرت · ' + totals.chars + ' حرف · هاش الكوربس ' + hash);
  Object.entries(inventory).forEach(([k, v]) => console.log('  ' + k + ': ' + v.length + ' شاشة · ' + v.reduce((a, x) => a + x.words, 0) + ' كلمة'));
  const byKind = {}; hits.forEach((h) => { byKind[h.kind] = (byKind[h.kind] || 0) + 1; });
  console.log('  ' + Object.entries(byKind).map(([k, v]) => k + ' = ' + v).join(' · '));
  const seen = new Set();
  hits.slice(0, 60).forEach((h) => { const k = h.kind + h.token; if (seen.has(k)) return; seen.add(k); console.log('  [' + h.kind + '] ' + h.token + ' — #' + h.route + ' [' + h.role + '] — ' + h.ctx); });
  const latinTop = Object.entries(latin).sort((a, b) => b[1] - a[1]).slice(0, 15);
  if (latinTop.length) console.log('  أكتر كلمات إنجليزية: ' + latinTop.map(([k, v]) => k + ':' + v).join(' '));
}
/* 0.36.276: التعليقات مش نص ظاهر — البوابة على النص الظاهر فقط */
process.exit(hits.filter(h => !h.comment).length);
