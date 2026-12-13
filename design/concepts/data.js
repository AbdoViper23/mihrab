/* Shared mock content for the Mihrab design concepts.
 * Content comes from the real demo seed (scripts/seed-demo.ts): mosques, lessons,
 * teachers, posts. Follower numbers and "time ago" values are illustrative.
 * Usage in a concept:  const { L, D, dir } = MIHRAB.load()   // reads ?lang=en|ar
 */
(function () {
  // YouTube thumbnail for a video id (filled with verified ids from the research agent).
  const yt = (id) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
  const VID = {
    yusuf3: '5JAuXV-kXVs',
    salah: '2ZEmsdEOpbk',
    kahf: '1fgEjiJCI5E',
    latif: 'fiVuJXwitws',
    tajweed1: '-XqlPjTbwME',
    seerah1: 'nIpG-3Fvk4c',
    mulk: 'A5oQnNP0DR8',
    hadith1: 'VYWlWSS8kYg',
    yusuf1: 'r3ak4q52Cmg',
  }

  const mosquesEn = {
    noor: { id: 'noor', name: 'Masjid Al-Noor', short: 'Al-Noor', initials: 'AN', city: 'Cairo', area: 'Downtown', verified: true },
    rahmah: { id: 'rahmah', name: 'Masjid Al-Rahmah', short: 'Al-Rahmah', initials: 'AR', city: 'Cairo', area: 'Nasr City', verified: true },
    huda: { id: 'huda', name: 'Masjid Al-Huda', short: 'Al-Huda', initials: 'AH', city: 'Toronto', area: 'Dundas St E', verified: false },
  }
  const mosquesAr = {
    noor: { id: 'noor', name: 'مسجد النور', short: 'النور', initials: 'ن', city: 'القاهرة', area: 'وسط البلد', verified: true },
    rahmah: { id: 'rahmah', name: 'مسجد الرحمة', short: 'الرحمة', initials: 'ر', city: 'القاهرة', area: 'مدينة نصر', verified: true },
    huda: { id: 'huda', name: 'مسجد الهدى', short: 'الهدى', initials: 'هـ', city: 'تورونتو', area: 'شارع دونداس', verified: false },
  }

  const en = {
    ui: {
      appName: 'Mihrab',
      tabs: { home: 'Home', explore: 'Explore', map: 'Map', notifications: 'Activity', profile: 'Profile' },
      feedTabs: { following: 'Following', forYou: 'For you' },
      search: 'Search lessons, mosques, teachers',
      watch: 'Watch', save: 'Save', share: 'Share', addToCalendar: 'Add to calendar', remind: 'Remind me',
      follow: 'Follow', following: 'Following', message: 'WhatsApp', directions: 'Directions',
      followers: 'followers', lessons: 'lessons', recordings: 'recordings',
      profileTabs: { posts: 'Posts', lessons: 'Lessons', recordings: 'Recordings', circles: 'Circles' },
      thisWeek: 'This week', upcoming: 'Coming up', suggested: 'Mosques near you',
      newLabel: 'New', earlier: 'Earlier', seeAll: 'See all',
      kinds: { recording: 'New recording', lesson: 'New weekly lesson', event: 'Event', announcement: 'Announcement' },
      topics: { tafsir: 'Tafsir', tajweed: 'Tajweed', hadith: 'Hadith', fiqh: 'Fiqh', aqeedah: 'Aqeedah', seerah: 'Seerah', quran: 'Quran', arabic: 'Arabic', family: 'Family' },
      verified: 'Verified mosque',
      illustrative: 'Numbers are illustrative',
    },
    me: { name: 'Omar Hassan', initials: 'OH' },
    mosques: mosquesEn,
    stories: [
      { mosque: 'noor', fresh: true },
      { mosque: 'rahmah', fresh: true },
      { mosque: 'huda', fresh: false },
      { circle: 'Kids Hifz', initials: 'KH', fresh: true },
    ],
    feed: [
      { id: 'f1', kind: 'recording', mosque: 'noor', ago: '2h', topic: 'tafsir',
        title: 'Tafsir of Surah Yusuf — Ep. 3', subtitle: 'Steadfastness & Integrity (12:23–35)',
        teacher: 'Sheikh Ahmad Al-Mansour', thumb: yt(VID.yusuf3) },
      { id: 'f2', kind: 'event', mosque: 'noor', ago: '5h',
        title: 'Community Fajr & Breakfast Gathering',
        body: 'Join neighbors and families after Fajr this Saturday for a short reminder by Sheikh Ahmad, followed by tea and warm ful & falafel.',
        date: { day: '19', month: 'Dec', weekday: 'Saturday', time: '05:30' } },
      { id: 'f3', kind: 'lesson', mosque: 'rahmah', ago: '1d', topic: 'aqeedah',
        title: 'Names & Attributes of Allah', teacher: 'Sheikh Ibrahim Khalil',
        schedule: 'Every Tuesday · 19:45', next: 'Tue 19:45 · in 2 days' },
      { id: 'f4', kind: 'recording', mosque: 'rahmah', ago: '1d', topic: 'fiqh',
        title: 'Fiqh of Purification & Prayer — Lesson 2', subtitle: 'Pillars of Salah',
        teacher: 'Dr. Hassan El-Banna', thumb: yt(VID.salah) },
      { id: 'f5', kind: 'announcement', mosque: 'noor', ago: '2d',
        title: 'Winter schedule — Isha & evening lessons',
        body: 'Starting this week, Isha iqamah is at 19:00 and all Thursday Tafsir lessons begin at 19:30 in the main hall. Recordings are uploaded every Friday.' },
      { id: 'f6', kind: 'recording', mosque: 'huda', ago: '3d', topic: 'tafsir',
        title: 'Evening Tafsir: Surah Al-Kahf', subtitle: 'The People of the Cave',
        teacher: 'Imam Bilal Siddiqui', thumb: yt(VID.kahf) },
    ],
    profile: {
      mosque: 'noor',
      bio: 'A welcoming neighborhood mosque in downtown Cairo hosting weekly tafsir, tajweed, and family circles.',
      address: '14 Al-Tahrir St, Downtown, Cairo',
      stats: { followers: '1,284', lessons: '5', recordings: '11' },
      week: [
        { day: 'Sun', time: '20:00', title: 'Forty Hadith of Imam Al-Nawawi', teacher: 'Sheikh Kareem Mansour', topic: 'hadith' },
        { day: 'Mon', time: '18:15', title: 'Foundations of Tajweed', teacher: 'Qari Mahmoud El-Sayed', topic: 'tajweed' },
        { day: 'Tue', time: '10:30', title: 'Sisters Quran Reflection Circle', teacher: 'Ustadha Fatima Zahra', topic: 'quran' },
        { day: 'Thu', time: '19:30', title: 'Tafsir of Surah Yusuf', teacher: 'Sheikh Ahmad Al-Mansour', topic: 'tafsir' },
        { day: 'Fri', time: '17:00', title: 'Stories from the Seerah for Youth', teacher: 'Ustadh Tariq Nabil', topic: 'seerah' },
      ],
      grid: [
        { title: 'Tafsir Surah Yusuf — Ep. 3', thumb: yt(VID.yusuf3) },
        { title: 'Tajweed — Makharij', thumb: yt(VID.tajweed1) },
        { title: 'Seerah for Youth — Part 1', thumb: yt(VID.seerah1) },
        { title: 'Surah Al-Mulk Reflection', thumb: yt(VID.mulk) },
        { title: 'Nawawi 40 — Hadith 1', thumb: yt(VID.hadith1) },
        { title: 'Tafsir Surah Yusuf — Ep. 1', thumb: yt(VID.yusuf1) },
      ],
    },
    notifications: [
      { group: 'new', mosque: 'rahmah', text: ['Masjid Al-Rahmah', ' posted a new recording: Names of Allah — Al-Latif'], ago: '2h', thumb: yt(VID.latif), unread: true },
      { group: 'new', mosque: 'noor', text: ['Masjid Al-Noor', ' posted an event: Community Fajr & Breakfast Gathering'], ago: '5h', unread: true },
      { group: 'new', circle: 'KH', text: ['Ustadh Tariq', ' recorded progress for Yusuf: An-Naba 1–10 · tajweed 4/5'], ago: '8h', unread: true },
      { group: 'earlier', mosque: 'rahmah', text: ['Masjid Al-Rahmah', ' added a new weekly lesson: Names & Attributes of Allah'], ago: '1d' },
      { group: 'earlier', mosque: 'rahmah', text: ['Masjid Al-Rahmah', ' added a new weekly lesson: Prophetic Parenting & Family Harmony'], ago: '2d' },
      { group: 'earlier', circle: 'KH', text: ['Ustadh Tariq', ' sent a message about Yusuf'], ago: '3d' },
    ],
  }

  const ar = {
    ui: {
      appName: 'مِحراب',
      tabs: { home: 'الرئيسية', explore: 'استكشف', map: 'الخريطة', notifications: 'النشاط', profile: 'حسابي' },
      feedTabs: { following: 'أتابعها', forYou: 'مقترحة لك' },
      search: 'ابحث عن درس أو مسجد أو شيخ',
      watch: 'شاهد', save: 'حفظ', share: 'مشاركة', addToCalendar: 'أضف للتقويم', remind: 'ذكّرني',
      follow: 'متابعة', following: 'تتابعه', message: 'واتساب', directions: 'الاتجاهات',
      followers: 'متابع', lessons: 'دروس', recordings: 'تسجيلات',
      profileTabs: { posts: 'المنشورات', lessons: 'الدروس', recordings: 'التسجيلات', circles: 'الحلقات' },
      thisWeek: 'هذا الأسبوع', upcoming: 'القادم', suggested: 'مساجد قريبة منك',
      newLabel: 'جديد', earlier: 'سابقاً', seeAll: 'عرض الكل',
      kinds: { recording: 'تسجيل جديد', lesson: 'درس أسبوعي جديد', event: 'فعالية', announcement: 'إعلان' },
      topics: { tafsir: 'تفسير', tajweed: 'تجويد', hadith: 'حديث', fiqh: 'فقه', aqeedah: 'عقيدة', seerah: 'سيرة', quran: 'قرآن', arabic: 'لغة عربية', family: 'أسرة' },
      verified: 'مسجد موثّق',
      illustrative: 'الأرقام توضيحية',
    },
    me: { name: 'عمر حسن', initials: 'ع' },
    mosques: mosquesAr,
    stories: [
      { mosque: 'noor', fresh: true },
      { mosque: 'rahmah', fresh: true },
      { mosque: 'huda', fresh: false },
      { circle: 'حلقة الحفظ', initials: 'ح', fresh: true },
    ],
    feed: [
      { id: 'f1', kind: 'recording', mosque: 'noor', ago: 'منذ ساعتين', topic: 'tafsir',
        title: 'تفسير سورة يوسف — الحلقة ٣', subtitle: 'الثبات والعفة (١٢: ٢٣–٣٥)',
        teacher: 'الشيخ أحمد المنصور', thumb: yt(VID.yusuf3) },
      { id: 'f2', kind: 'event', mosque: 'noor', ago: 'منذ ٥ ساعات',
        title: 'لقاء الفجر والإفطار الجماعي',
        body: 'انضموا إلينا بعد صلاة الفجر يوم السبت لتذكرة قصيرة مع الشيخ أحمد، ثم شاي وفول وفلافل.',
        date: { day: '١٩', month: 'ديسمبر', weekday: 'السبت', time: '٥:٣٠ ص' } },
      { id: 'f3', kind: 'lesson', mosque: 'rahmah', ago: 'أمس', topic: 'aqeedah',
        title: 'أسماء الله الحسنى وصفاته', teacher: 'الشيخ إبراهيم خليل',
        schedule: 'كل ثلاثاء · ٧:٤٥ م', next: 'الثلاثاء ٧:٤٥ م · بعد يومين' },
      { id: 'f4', kind: 'recording', mosque: 'rahmah', ago: 'أمس', topic: 'fiqh',
        title: 'فقه الطهارة والصلاة — الدرس ٢', subtitle: 'أركان الصلاة',
        teacher: 'د. حسن البنا', thumb: yt(VID.salah) },
      { id: 'f5', kind: 'announcement', mosque: 'noor', ago: 'منذ يومين',
        title: 'مواعيد الشتاء — العشاء ودروس المساء',
        body: 'ابتداءً من هذا الأسبوع، إقامة العشاء الساعة ٧ مساءً، ودروس التفسير يوم الخميس تبدأ ٧:٣٠ في القاعة الرئيسية. التسجيلات تُرفع كل جمعة.' },
      { id: 'f6', kind: 'recording', mosque: 'huda', ago: 'منذ ٣ أيام', topic: 'tafsir',
        title: 'تفسير المساء: سورة الكهف', subtitle: 'أصحاب الكهف',
        teacher: 'الإمام بلال صديقي', thumb: yt(VID.kahf) },
    ],
    profile: {
      mosque: 'noor',
      bio: 'مسجد الحي في وسط القاهرة، يستضيف دروس التفسير والتجويد وحلقات الأسرة أسبوعياً.',
      address: '١٤ شارع التحرير، وسط البلد، القاهرة',
      stats: { followers: '١٬٢٨٤', lessons: '٥', recordings: '١١' },
      week: [
        { day: 'الأحد', time: '٨:٠٠ م', title: 'الأربعون النووية', teacher: 'الشيخ كريم منصور', topic: 'hadith' },
        { day: 'الاثنين', time: '٦:١٥ م', title: 'أساسيات التجويد', teacher: 'القارئ محمود السيد', topic: 'tajweed' },
        { day: 'الثلاثاء', time: '١٠:٣٠ ص', title: 'حلقة تدبر القرآن للأخوات', teacher: 'الأستاذة فاطمة الزهراء', topic: 'quran' },
        { day: 'الخميس', time: '٧:٣٠ م', title: 'تفسير سورة يوسف', teacher: 'الشيخ أحمد المنصور', topic: 'tafsir' },
        { day: 'الجمعة', time: '٥:٠٠ م', title: 'قصص من السيرة للشباب', teacher: 'الأستاذ طارق نبيل', topic: 'seerah' },
      ],
      grid: [
        { title: 'تفسير سورة يوسف — ٣', thumb: yt(VID.yusuf3) },
        { title: 'التجويد — المخارج', thumb: yt(VID.tajweed1) },
        { title: 'السيرة للشباب — ١', thumb: yt(VID.seerah1) },
        { title: 'تدبر سورة الملك', thumb: yt(VID.mulk) },
        { title: 'الأربعون النووية — ١', thumb: yt(VID.hadith1) },
        { title: 'تفسير سورة يوسف — ١', thumb: yt(VID.yusuf1) },
      ],
    },
    notifications: [
      { group: 'new', mosque: 'rahmah', text: ['مسجد الرحمة', ' نشر تسجيلاً جديداً: أسماء الله — اللطيف'], ago: 'منذ ساعتين', thumb: yt(VID.latif), unread: true },
      { group: 'new', mosque: 'noor', text: ['مسجد النور', ' أعلن عن فعالية: لقاء الفجر والإفطار الجماعي'], ago: 'منذ ٥ ساعات', unread: true },
      { group: 'new', circle: 'ح', text: ['الأستاذ طارق', ' سجّل تقدّم يوسف: النبأ ١–١٠ · التجويد ٤/٥'], ago: 'منذ ٨ ساعات', unread: true },
      { group: 'earlier', mosque: 'rahmah', text: ['مسجد الرحمة', ' أضاف درساً أسبوعياً: أسماء الله الحسنى وصفاته'], ago: 'أمس' },
      { group: 'earlier', mosque: 'rahmah', text: ['مسجد الرحمة', ' أضاف درساً أسبوعياً: التربية النبوية ووئام الأسرة'], ago: 'منذ يومين' },
      { group: 'earlier', circle: 'ح', text: ['الأستاذ طارق', ' أرسل رسالة بخصوص يوسف'], ago: 'منذ ٣ أيام' },
    ],
  }

  window.MIHRAB = {
    data: { en, ar },
    load() {
      const L = new URLSearchParams(location.search).get('lang') === 'ar' ? 'ar' : 'en'
      const dir = L === 'ar' ? 'rtl' : 'ltr'
      document.documentElement.lang = L
      document.documentElement.dir = dir
      return { L, D: L === 'ar' ? ar : en, dir }
    },
  }
})()
