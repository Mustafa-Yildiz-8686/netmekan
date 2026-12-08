import { randomBytes, randomUUID } from "node:crypto";
import path from "node:path";
import { hash } from "@node-rs/argon2";
import { config as loadEnv } from "dotenv";
import { createPrismaClient } from "../src/index";

loadEnv({ path: path.resolve(process.cwd(), "../../.env"), quiet: true });
loadEnv({ quiet: true });

/**
 * Development seed: idempotent, small and deterministic.
 * Modules register their flags here as they are built.
 */
const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");

const flags = [
  { key: "core", enabled: true },
  { key: "forum", enabled: true },
  { key: "chat", enabled: true },
  { key: "news", enabled: true },
  { key: "sozluk", enabled: true },
  { key: "games", enabled: true },
  { key: "dating", enabled: false },
] as const;

const settings = [
  { key: "site.name", value: "netmekan" },
  { key: "site.default_locale", value: "tr" },
  { key: "site.default_timezone", value: "Europe/Istanbul" },
] as const;

const permissions = [
  { key: "session:read", description: "Read own sessions" },
  { key: "session:revoke", description: "Revoke own sessions" },
  { key: "user:read", description: "Read own profile" },
  { key: "user:update", description: "Update own profile" },
  { key: "user:follow", description: "Follow and unfollow users" },
  { key: "user:block", description: "Block and unblock users" },
  { key: "user:mute", description: "Mute and unmute users" },
  { key: "user:export", description: "Export own data" },
  { key: "user:delete", description: "Delete own account" },
  { key: "media:upload", description: "Upload media" },
  { key: "media:delete", description: "Delete own media" },
  { key: "post:create", description: "Create forum content" },
  { key: "post:moderate", description: "Moderate forum content" },
  { key: "user:ban", description: "Apply sanctions to users" },
  { key: "admin:access", description: "Access the admin panel" },
] as const;

const rolePermissions: Record<string, string[]> = {
  member: [
    "session:read",
    "session:revoke",
    "user:read",
    "user:update",
    "user:follow",
    "user:block",
    "user:mute",
    "user:export",
    "user:delete",
    "media:upload",
    "media:delete",
    "post:create",
  ],
  moderator: [
    "session:read",
    "session:revoke",
    "user:read",
    "user:update",
    "user:follow",
    "user:block",
    "user:mute",
    "user:export",
    "user:delete",
    "media:upload",
    "media:delete",
    "post:create",
    "post:moderate",
    "user:ban",
    "admin:access",
  ],
  admin: permissions.map((permission) => permission.key),
  owner: permissions.map((permission) => permission.key),
};

const disposableEmailDomains = [
  "10minutemail.com",
  "dispostable.com",
  "getnada.com",
  "guerrillamail.com",
  "maildrop.cc",
  "mailinator.com",
  "sharklasers.com",
  "temp-mail.org",
  "tempmail.com",
  "throwawaymail.com",
  "trashmail.com",
  "yopmail.com",
];

function generatePublicId(length = 10): string {
  const alphabet = "0123456789abcdefghijklmnopqrstuvwxyz";
  const bytes = randomBytes(length);
  let id = "";
  for (const byte of bytes) id += alphabet[byte % alphabet.length] ?? "0";
  return id;
}

function normalizeUsername(username: string): string {
  return username.trim().toLocaleLowerCase("tr-TR");
}

async function seedAuthorization(): Promise<Map<string, string>> {
  for (const permission of permissions) {
    await prisma.permission.upsert({
      where: { key: permission.key },
      create: permission,
      update: { description: permission.description },
    });
  }

  const roleIds = new Map<string, string>();
  for (const [key, name] of [
    ["member", "Üye"],
    ["moderator", "Moderatör"],
    ["admin", "Yönetici"],
    ["owner", "Sahip"],
  ] as const) {
    const role = await prisma.role.upsert({
      where: { key },
      create: { id: randomUUID(), key, name },
      update: { name },
    });
    roleIds.set(key, role.id);

    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: (rolePermissions[key] ?? []).map((permissionKey) => ({
        roleId: role.id,
        permissionKey,
      })),
    });
  }

  return roleIds;
}

async function seedOwner(roleIds: Map<string, string>): Promise<void> {
  const email = process.env.SEED_OWNER_EMAIL || "owner@netmekan.local";
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.warn(`Seed: owner account already exists (${email}); password unchanged.`);
    return;
  }

  const configuredPassword = process.env.SEED_OWNER_PASSWORD;
  const password =
    configuredPassword && configuredPassword.length >= 10
      ? configuredPassword
      : randomBytes(18).toString("base64url");
  const passwordHash = await hash(password, {
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });

  const username = "owner";
  const roleId = roleIds.get("owner");
  if (!roleId) throw new Error("Owner role was not seeded");

  await prisma.user.create({
    data: {
      id: randomUUID(),
      publicId: generatePublicId(),
      email,
      emailVerifiedAt: new Date(),
      username,
      usernameNormalized: normalizeUsername(username),
      displayName: "netmekan owner",
      passwordHash,
      birthDate: new Date("1990-01-01T00:00:00.000Z"),
      locale: "tr",
      timezone: "Europe/Istanbul",
      roleId,
      status: "active",
      mustChangePassword: true,
      trustLevel: 4,
      termsVersionAccepted: process.env.TERMS_VERSION ?? "2026-12-02",
      privacyVersionAccepted: process.env.PRIVACY_VERSION ?? "2026-12-02",
    },
  });

  console.warn("──────────────────────────────────────────────────────────────");
  console.warn("Seeded owner account (change the password on first login):");
  console.warn(`  email:    ${email}`);
  console.warn(`  password: ${password}`);
  console.warn("──────────────────────────────────────────────────────────────");
}

async function seedForum(): Promise<void> {
  const forumMap: Array<{
    slug: string;
    nameTr: string;
    nameEn: string;
    descriptionTr: string;
    descriptionEn: string;
    boards: Array<{
      slug: string;
      nameTr: string;
      nameEn: string;
      type?: "discussion" | "qa" | "debate" | "news" | "announcement";
    }>;
  }> = [
    {
      slug: "netmekan",
      nameTr: "netmekan",
      nameEn: "netmekan",
      descriptionTr: "Site duyuruları, tanışma ve geri bildirim.",
      descriptionEn: "Announcements, introductions and feedback.",
      boards: [
        { slug: "duyurular", nameTr: "Duyurular", nameEn: "Announcements", type: "announcement" },
        { slug: "tanisma", nameTr: "Tanışma & Kahve", nameEn: "Introductions & Lounge" },
        { slug: "oneri-hata", nameTr: "Öneri & Hata Bildirimi", nameEn: "Feedback & Bugs" },
        { slug: "site-yapimi", nameTr: "Site Yapımı", nameEn: "How This Site Is Built" },
      ],
    },
    {
      slug: "gundem",
      nameTr: "Gündem & Tartışma",
      nameEn: "Current Affairs & Debate",
      descriptionTr: "Gündem, siyaset, felsefe ve ekonomi.",
      descriptionEn: "Current affairs, politics, philosophy and economy.",
      boards: [
        { slug: "gundem", nameTr: "Gündem", nameEn: "Current Affairs" },
        { slug: "siyaset", nameTr: "Siyaset & Toplum", nameEn: "Politics & Society" },
        { slug: "munazara", nameTr: "Münazara Salonu", nameEn: "Debate Hall", type: "debate" },
        { slug: "felsefe", nameTr: "Felsefe", nameEn: "Philosophy" },
        { slug: "ekonomi", nameTr: "Ekonomi", nameEn: "Economy" },
      ],
    },
    {
      slug: "teknoloji",
      nameTr: "Teknoloji",
      nameEn: "Technology",
      descriptionTr: "Yazılım, donanım, yapay zekâ ve güvenlik.",
      descriptionEn: "Software, hardware, AI and security.",
      boards: [
        { slug: "yazilim", nameTr: "Yazılım & Programlama", nameEn: "Software & Programming" },
        { slug: "donanim", nameTr: "Donanım", nameEn: "Hardware" },
        { slug: "yapay-zeka", nameTr: "Yapay Zekâ", nameEn: "Artificial Intelligence" },
        { slug: "mobil", nameTr: "Mobil", nameEn: "Mobile" },
        { slug: "siber-guvenlik", nameTr: "Siber Güvenlik", nameEn: "Cyber Security" },
        { slug: "linux", nameTr: "Linux & Açık Kaynak", nameEn: "Linux & Open Source" },
        { slug: "soru-cevap", nameTr: "Soru-Cevap", nameEn: "Tech Q&A", type: "qa" },
      ],
    },
    {
      slug: "oyun",
      nameTr: "Oyun",
      nameEn: "Gaming",
      descriptionTr: "Oyun sohbeti, platformlar ve satranç.",
      descriptionEn: "Game talk, platforms and chess.",
      boards: [
        { slug: "oyun-genel", nameTr: "Oyun Genel", nameEn: "General Gaming" },
        { slug: "pc-oyun", nameTr: "PC", nameEn: "PC" },
        { slug: "konsol", nameTr: "Konsol", nameEn: "Console" },
        { slug: "mobil-oyun", nameTr: "Mobil Oyun", nameEn: "Mobile Gaming" },
        { slug: "satranc", nameTr: "Satranç & Akıl Oyunları", nameEn: "Chess & Puzzles" },
      ],
    },
    {
      slug: "ogrenci",
      nameTr: "Öğrenci & Kariyer",
      nameEn: "Student & Career",
      descriptionTr: "Üniversite, sınavlar, ders notları ve kariyer.",
      descriptionEn: "University, exams, study notes and careers.",
      boards: [
        { slug: "universite", nameTr: "Üniversite Hayatı", nameEn: "University Life" },
        { slug: "sinavlar", nameTr: "Sınavlar", nameEn: "Exams" },
        {
          slug: "ders-notlari",
          nameTr: "Ders Notları & Kaynaklar",
          nameEn: "Study Notes & Resources",
        },
        { slug: "kariyer", nameTr: "Kariyer & İş", nameEn: "Career & Jobs" },
      ],
    },
    {
      slug: "kultur",
      nameTr: "Sinema, Dizi & Kültür",
      nameEn: "Film, TV & Culture",
      descriptionTr: "Film, dizi, kitap, müzik ve anime.",
      descriptionEn: "Film, TV, books, music and anime.",
      boards: [
        { slug: "film", nameTr: "Film", nameEn: "Film" },
        { slug: "dizi", nameTr: "Dizi", nameEn: "TV Series" },
        { slug: "kitap", nameTr: "Kitap", nameEn: "Books" },
        { slug: "muzik", nameTr: "Müzik", nameEn: "Music" },
        { slug: "anime", nameTr: "Anime & Çizgi", nameEn: "Anime & Comics" },
      ],
    },
    {
      slug: "yasam",
      nameTr: "Yaşam",
      nameEn: "Life",
      descriptionTr: "Gündelik hayat, ilişkiler, spor ve seyahat.",
      descriptionEn: "Everyday life, relationships, sports and travel.",
      boards: [
        { slug: "gundelik", nameTr: "Gündelik Hayat", nameEn: "Everyday Life" },
        { slug: "iliskiler", nameTr: "İlişkiler", nameEn: "Relationships" },
        { slug: "spor", nameTr: "Spor", nameEn: "Sports" },
        { slug: "seyahat", nameTr: "Seyahat", nameEn: "Travel" },
        { slug: "yemek", nameTr: "Yemek", nameEn: "Food" },
        { slug: "evcil", nameTr: "Evcil Hayvanlar", nameEn: "Pets" },
      ],
    },
    {
      slug: "international",
      nameTr: "International",
      nameEn: "International",
      descriptionTr: "English lounge and language exchange.",
      descriptionEn: "English lounge and language exchange.",
      boards: [
        { slug: "english-lounge", nameTr: "English Lounge", nameEn: "English Lounge" },
        { slug: "language-exchange", nameTr: "Dil Değişimi", nameEn: "Language Exchange" },
      ],
    },
    {
      slug: "arsiv",
      nameTr: "Arşiv",
      nameEn: "Archive",
      descriptionTr: "Eski ve arşivlenmiş panolar.",
      descriptionEn: "Old and archived boards.",
      boards: [{ slug: "arsiv", nameTr: "Arşiv", nameEn: "Archive" }],
    },
  ];

  for (const [categoryIndex, category] of forumMap.entries()) {
    const row = await prisma.category.upsert({
      where: { slug: category.slug },
      create: {
        id: randomUUID(),
        slug: category.slug,
        nameTr: category.nameTr,
        nameEn: category.nameEn,
        descriptionTr: category.descriptionTr,
        descriptionEn: category.descriptionEn,
        position: categoryIndex,
      },
      update: {
        nameTr: category.nameTr,
        nameEn: category.nameEn,
        descriptionTr: category.descriptionTr,
        descriptionEn: category.descriptionEn,
        position: categoryIndex,
      },
    });
    for (const [boardIndex, board] of category.boards.entries()) {
      await prisma.board.upsert({
        where: { slug: board.slug },
        create: {
          id: randomUUID(),
          slug: board.slug,
          categoryId: row.id,
          nameTr: board.nameTr,
          nameEn: board.nameEn,
          type: board.type ?? "discussion",
          position: boardIndex,
        },
        update: {
          categoryId: row.id,
          nameTr: board.nameTr,
          nameEn: board.nameEn,
          type: board.type ?? "discussion",
          position: boardIndex,
        },
      });
    }
  }

  const owner = await prisma.user.findUnique({
    where: { email: process.env.SEED_OWNER_EMAIL || "owner@netmekan.local" },
  });
  const welcomeBoard = await prisma.board.findUnique({ where: { slug: "tanisma" } });
  if (owner && welcomeBoard && welcomeBoard.threadCount === 0) {
    const threadId = randomUUID();
    const postId = randomUUID();
    const body =
      "netmekan'a hoş geldin! Burası tanışma ve günlük sohbet panosu. Kendini tanıt, bir kahve söyle ve topluluğa katıl.";
    await prisma.$transaction([
      prisma.thread.create({
        data: {
          id: threadId,
          publicId: generatePublicId(),
          boardId: welcomeBoard.id,
          authorId: owner.id,
          title: "Hoş geldin! Kendini tanıt",
          excerpt: body,
          postCount: 1,
          replyCount: 0,
          lastPostAt: new Date(),
        },
      }),
      prisma.post.create({
        data: {
          id: postId,
          publicId: generatePublicId(),
          threadId,
          authorId: owner.id,
          postNumber: 1,
          bodyMd: body,
          bodyHtml: `<p>${body}</p>`,
          plainText: body,
        },
      }),
      prisma.board.update({
        where: { id: welcomeBoard.id },
        data: { threadCount: 1, postCount: 1, lastPostAt: new Date() },
      }),
    ]);
    await prisma.thread.update({ where: { id: threadId }, data: { lastPostId: postId } });
  }

  const officialRooms = [
    { slug: "sohbet", title: "Sohbet", topic: "Günlük sohbet ve tanışma", category: "Sohbet" },
    {
      slug: "teknoloji",
      title: "Teknoloji",
      topic: "Yazılım, donanım ve yapay zekâ",
      category: "Teknoloji",
    },
    { slug: "oyun", title: "Oyun", topic: "Oyun sohbeti ve takım arkadaşı", category: "Oyun" },
    { slug: "ogrenci", title: "Öğrenci", topic: "Ders, sınav ve kampüs", category: "Öğrenci" },
  ];
  if (owner) {
    for (const room of officialRooms) {
      const existing = await prisma.conversation.findUnique({ where: { slug: room.slug } });
      if (existing) continue;
      await prisma.conversation.create({
        data: {
          id: randomUUID(),
          kind: "room",
          slug: room.slug,
          title: room.title,
          topic: room.topic,
          category: room.category,
          isPublic: true,
          ownerId: owner.id,
          members: { create: { userId: owner.id, role: "owner" } },
        },
      });
    }
  }

  const newsSources = [
    {
      name: "BBC Türkçe",
      url: "https://feeds.bbci.co.uk/turkce/rss.xml",
      siteUrl: "https://www.bbc.com/turkce",
      category: "Dünya",
      lang: "tr",
    },
    {
      name: "Hacker News",
      url: "https://hnrss.org/frontpage",
      siteUrl: "https://news.ycombinator.com",
      category: "Teknoloji",
      lang: "en",
    },
  ];
  for (const source of newsSources) {
    const existing = await prisma.newsSource.findUnique({ where: { url: source.url } });
    if (existing) continue;
    await prisma.newsSource.create({
      data: { id: randomUUID(), ...source },
    });
  }

  const sozlukSeed = [
    {
      title: "netmekan",
      entries: [
        "Burası netmekan: forum, sözlük, sohbet ve daha fazlası bir arada. Hoş geldin.",
        "Kurucu notu: burada amaç hızlı cevap değil, düşünerek yazmak.",
      ],
    },
    {
      title: "merhaba",
      entries: ["Yeni gelenlerin ilk entry’sini yazdığı başlık. (bkz: netmekan)"],
    },
    {
      title: "kahve",
      entries: ["Sabahın tek gerçek çözümü. (ara: demleme)"],
    },
  ];
  if (owner) {
    for (const topic of sozlukSeed) {
      const normalized = topic.title.normalize("NFC").toLowerCase();
      const existing = await prisma.sozlukTopic.findUnique({
        where: { titleNormalized: normalized },
      });
      if (existing) continue;
      const topicId = randomUUID();
      await prisma.sozlukTopic.create({
        data: {
          id: topicId,
          publicId: randomUUID().replaceAll("-", "").slice(0, 12),
          title: normalized,
          titleNormalized: normalized,
          createdById: owner.id,
          entryCount: topic.entries.length,
          lastEntryAt: new Date(),
          entries: {
            create: topic.entries.map((body, index) => ({
              id: randomUUID(),
              publicId: randomUUID().replaceAll("-", "").slice(0, 12),
              authorId: owner.id,
              entryNumber: index + 1,
              bodyMd: body,
              bodyHtml: `<p>${body}</p>`,
              plainText: body,
            })),
          },
        },
      });
    }
  }

  const cinemaTitle = await prisma.cinemaTitle.findUnique({ where: { slug: "nosferatu-1922" } });
  if (!cinemaTitle) {
    await prisma.cinemaTitle.create({
      data: {
        id: randomUUID(),
        publicId: randomUUID().replaceAll("-", "").slice(0, 12),
        slug: "nosferatu-1922",
        title: "Nosferatu",
        originalTitle: "Nosferatu, eine Symphonie des Grauens",
        year: 1922,
        overview:
          "F. W. Murnau'nun sessiz dönem başyapıtı; kamu malı bir Alman dışavurumcu korku filmi.",
        genres: ["Korku", "Sessiz Film"],
        language: "de",
        sources: {
          create: {
            id: randomUUID(),
            provider: "archive_org",
            kind: "full",
            externalId: "nosferatu",
            licence: "Public domain",
          },
        },
      },
    });
  }

  const marketCategories = [
    ["elektronik", "Elektronik", "Electronics", false],
    ["kitap-ders", "Kitap & Ders Notu", "Books & Notes", false],
    ["ev-yasam", "Ev & Yaşam", "Home & Living", false],
    ["giyim", "Giyim", "Clothing", false],
    ["hobi-koleksiyon", "Hobi & Koleksiyon", "Hobby & Collectibles", false],
    ["spor", "Spor", "Sports", false],
    ["muzik-aletleri", "Müzik Aletleri", "Instruments", false],
    ["ogrenci", "Öğrenci", "Student", false],
    ["hizmetler", "Hizmetler", "Services", true],
    ["diger", "Diğer", "Other", false],
  ] as const;
  for (const [slug, nameTr, nameEn, restricted] of marketCategories) {
    await prisma.marketCategory.upsert({
      where: { slug },
      create: { id: randomUUID(), slug, nameTr, nameEn, restricted },
      update: { nameTr, nameEn, restricted },
    });
  }

  const universities = [
    ["Boğaziçi Üniversitesi", "İstanbul", "bogazici"],
    ["Orta Doğu Teknik Üniversitesi", "Ankara", "odtu"],
    ["İstanbul Teknik Üniversitesi", "İstanbul", "itu"],
    ["Hacettepe Üniversitesi", "Ankara", "hacettepe"],
    ["Ege Üniversitesi", "İzmir", "ege"],
    ["Ankara Üniversitesi", "Ankara", "ankara"],
    ["Marmara Üniversitesi", "İstanbul", "marmara"],
    ["Gazi Üniversitesi", "Ankara", "gazi"],
    ["Dokuz Eylül Üniversitesi", "İzmir", "dokuz-eylul"],
    ["Yıldız Teknik Üniversitesi", "İstanbul", "yildiz"],
  ] as const;
  for (const [name, city, slug] of universities) {
    const existing = await prisma.university.findUnique({ where: { slug } });
    if (existing) continue;
    await prisma.university.create({ data: { id: randomUUID(), name, city, slug } });
  }

  const externalCourses = [
    {
      slug: "cs50",
      title: "CS50: Bilgisayar Bilimlerine Giriş",
      description: "Harvard'ın ücretsiz giriş dersi: algoritmalar, C, Python, SQL ve web.",
      provider: "Harvard / edX",
      externalUrl: "https://cs50.harvard.edu/x/",
      language: "en",
      level: "beginner" as const,
      topics: ["bilgisayar bilimi", "programlama"],
      estimatedHours: 100,
    },
    {
      slug: "the-odin-project",
      title: "The Odin Project",
      description: "Proje tabanlı, açık kaynak tam yığın web geliştirme müfredatı.",
      provider: "The Odin Project",
      externalUrl: "https://www.theodinproject.com/",
      language: "en",
      level: "beginner" as const,
      topics: ["web", "javascript"],
      estimatedHours: 300,
    },
    {
      slug: "khan-akademi-matematik",
      title: "Khan Akademi Matematik",
      description: "Temel matematikten calculus'a kadar ücretsiz dersler ve alıştırmalar.",
      provider: "Khan Academy",
      externalUrl: "https://tr.khanacademy.org/math",
      language: "tr",
      level: "beginner" as const,
      topics: ["matematik"],
      estimatedHours: 80,
    },
  ];
  for (const course of externalCourses) {
    const existing = await prisma.course.findUnique({ where: { slug: course.slug } });
    if (existing) continue;
    await prisma.course.create({
      data: {
        id: randomUUID(),
        ...course,
        kind: "external",
        isPublished: true,
        linkStatus: "unknown",
      },
    });
  }

  const flagshipSlug = "netmekan-nasil-yapildi";
  const flagship = await prisma.course.findUnique({ where: { slug: flagshipSlug } });
  if (!flagship) {
    await prisma.course.create({
      data: {
        id: randomUUID(),
        slug: flagshipSlug,
        title: "netmekan Nasıl Yapıldı",
        description:
          "Bu sitenin mimarisini kendi derslerinden öğren: istek yolu, veritabanı, realtime ve güvenlik.",
        kind: "internal",
        language: "tr",
        level: "beginner",
        topics: ["mimari", "web"],
        estimatedHours: 2,
        isPublished: true,
        lessons: {
          create: [
            {
              id: randomUUID(),
              slug: "bir-istegin-yolculugu",
              title: "Bir isteğin yolculuğu",
              position: 1,
              bodyMd:
                "Tarayıcıdan çıkan bir istek Caddy'ye, oradan API'ye gider. API oturumu doğrular, veritabanını okur ve JSON döner.\n\nBu derste katmanları ve aralarındaki sözleşmeleri öğreniyoruz.",
              bodyHtml:
                "<p>Tarayıcıdan çıkan bir istek Caddy'ye, oradan API'ye gider. API oturumu doğrular, veritabanını okur ve JSON döner.</p><p>Bu derste katmanları ve aralarındaki sözleşmeleri öğreniyoruz.</p>",
              quiz: {
                create: [
                  {
                    id: randomUUID(),
                    kind: "single",
                    prompt: "Aynı origin'i korumak neyi kolaylaştırır?",
                    options: ["Cookie, CSRF ve CORS", "Veritabanı yedeği", "CSS derleme"],
                    correctIndex: 0,
                    explanation: "Tek origin, tarayıcının çerez ve CSRF kurallarını basitleştirir.",
                    position: 1,
                  },
                ],
              },
            },
            {
              id: randomUUID(),
              slug: "veritabani-ve-migration",
              title: "Veritabanı ve migration",
              position: 2,
              bodyMd:
                "Şema Prisma ile tanımlanır. Migration'lar sürüm kontrolündedir; üretimde `migrate deploy` çalışır. Geriye dönük uyumlu migration, güvenli dağıtımın temelidir.",
              bodyHtml:
                "<p>Şema Prisma ile tanımlanır. Migration'lar sürüm kontrolündedir; üretimde <code>migrate deploy</code> çalışır.</p><p>Geriye dönük uyumlu migration, güvenli dağıtımın temelidir.</p>",
              quiz: {
                create: [
                  {
                    id: randomUUID(),
                    kind: "true_false",
                    prompt: "Üretimde prisma migrate dev kullanılmalıdır.",
                    options: ["Doğru", "Yanlış"],
                    correctIndex: 1,
                    explanation:
                      "Üretimde migrate deploy kullanılır; dev komutu şema değiştirebilir.",
                    position: 1,
                  },
                ],
              },
            },
            {
              id: randomUUID(),
              slug: "realtime-ve-redis",
              title: "Realtime ve Redis",
              position: 3,
              bodyMd:
                "Socket.IO odaları canlı mesajları taşır. Birden fazla API/realtime örneği olduğunda Redis adapter, odaları süreçler arasında paylaşır.",
              bodyHtml:
                "<p>Socket.IO odaları canlı mesajları taşır. Birden fazla örnek olduğunda Redis adapter, odaları süreçler arasında paylaşır.</p>",
            },
          ],
        },
      },
    });
  }
}

async function seedBadges(): Promise<void> {
  const badges = [
    {
      key: "welcome",
      nameTr: "Hoş geldin",
      nameEn: "Welcome",
      description: "Verified email",
      tier: "bronze" as const,
    },
    {
      key: "first-post",
      nameTr: "İlk gönderi",
      nameEn: "First Post",
      description: "Created the first thread",
      tier: "bronze" as const,
    },
    {
      key: "autobiographer",
      nameTr: "Otobiyograf",
      nameEn: "Autobiographer",
      description: "Completed the profile bio",
      tier: "bronze" as const,
    },
    {
      key: "supporter",
      nameTr: "Destekçi",
      nameEn: "Supporter",
      description: "Supported netmekan in sandbox checkout",
      tier: "gold" as const,
    },
    {
      key: "game-first",
      nameTr: "İlk oyun",
      nameEn: "First Game",
      description: "Finished a game",
      tier: "bronze" as const,
    },
    {
      key: "game-merge-128",
      nameTr: "128 ustası",
      nameEn: "128 Master",
      description: "Reached 128 in Birleştir",
      tier: "silver" as const,
    },
    {
      key: "game-merge-512",
      nameTr: "512 efsanesi",
      nameEn: "512 Legend",
      description: "Reached 512 in Birleştir",
      tier: "gold" as const,
    },
    {
      key: "game-ten",
      nameTr: "Oyun kurdu",
      nameEn: "Game Veteran",
      description: "Finished 10 games",
      tier: "silver" as const,
    },
    {
      key: "founding-member",
      nameTr: "Kurucu üye",
      nameEn: "Founding Member",
      description: "Joined in the first 30 days",
      tier: "gold" as const,
    },
  ];
  for (const badge of badges) {
    await prisma.badge.upsert({
      where: { key: badge.key },
      create: { id: randomUUID(), ...badge },
      update: {
        nameTr: badge.nameTr,
        nameEn: badge.nameEn,
        description: badge.description,
        tier: badge.tier,
      },
    });
  }
}

async function main(): Promise<void> {
  for (const flag of flags) {
    await prisma.featureFlag.upsert({
      where: { key: flag.key },
      create: { key: flag.key, enabled: flag.enabled, updatedBy: "seed" },
      update: {},
    });
  }

  for (const setting of settings) {
    await prisma.siteSetting.upsert({
      where: { key: setting.key },
      create: { key: setting.key, value: setting.value },
      update: {},
    });
  }

  for (const domain of disposableEmailDomains) {
    await prisma.emailDomainBlock.upsert({
      where: { domain },
      create: { domain, reason: "disposable email provider" },
      update: {},
    });
  }

  const roleIds = await seedAuthorization();
  await seedOwner(roleIds);
  await seedForum();
  await seedBadges();

  const flagCount = await prisma.featureFlag.count();
  const settingCount = await prisma.siteSetting.count();
  console.warn(
    `Seed complete: ${flagCount} feature flags, ${settingCount} site settings, ${permissions.length} permissions, ${roleIds.size} roles, ${disposableEmailDomains.length} blocked email domains.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
