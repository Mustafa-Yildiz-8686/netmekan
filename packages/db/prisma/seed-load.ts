import { config as loadEnv } from "dotenv";
import path from "node:path";
import { createPrismaClient } from "../src/index";

loadEnv({ path: path.resolve(process.cwd(), "../../.env"), quiet: true });
loadEnv({ quiet: true });

const prisma = createPrismaClient(process.env.DATABASE_URL ?? "");
const threads = Number.parseInt(process.env.LOAD_THREADS ?? "10000", 10);
const postsPerThread = Number.parseInt(process.env.LOAD_POSTS_PER_THREAD ?? "20", 10);

async function main(): Promise<void> {
  if (process.env.LOAD_CLEAN === "1") {
    const deleted = await prisma.thread.deleteMany({
      where: { title: { startsWith: "Yük testi" } },
    });
    await prisma.$executeRaw`
      UPDATE boards b
      SET thread_count = (
            SELECT count(*) FROM threads t WHERE t.board_id = b.id AND t.deleted_at IS NULL
          ),
          post_count = (
            SELECT count(*) FROM posts p
            JOIN threads t ON t.id = p.thread_id
            WHERE t.board_id = b.id AND p.deleted_at IS NULL
          ),
          last_post_at = (
            SELECT max(t.last_post_at) FROM threads t WHERE t.board_id = b.id AND t.deleted_at IS NULL
          )
    `;
    console.warn(`Removed ${deleted.count} load-test threads and recalculated board counters.`);
    return;
  }

  const owner = await prisma.user.findFirst({ where: { role: { key: "owner" } } });
  const board = await prisma.board.findUnique({ where: { slug: "yazilim" } });
  if (!owner || !board) throw new Error("Seed the owner and boards first");

  console.warn(`Inserting ${threads} threads × ${postsPerThread} posts…`);
  const started = Date.now();

  // One statement keeps the round trips low. Title prefix makes cleanup easy.
  const insertedThreads = await prisma.$executeRaw`
    INSERT INTO threads (
      id, public_id, board_id, author_id, title, excerpt, status,
      is_pinned, is_featured, reply_count, post_count, view_count,
      last_post_at, created_at, updated_at
    )
    SELECT
      gen_random_uuid()::text,
      substr(md5(random()::text), 1, 10),
      ${board.id}::text,
      ${owner.id}::text,
      'Yük testi konu ' || n,
      'Yük testi içerik ' || n,
      'open'::"ThreadStatus",
      false, false,
      ${postsPerThread} - 1,
      ${postsPerThread},
      0,
      now(),
      now(),
      now()
    FROM generate_series(1, ${threads}) AS n
  `;

  const insertedPosts = await prisma.$executeRaw`
    INSERT INTO posts (
      id, public_id, thread_id, author_id, post_number,
      body_md, body_html, plain_text, reaction_count, is_held,
      created_at, updated_at
    )
    SELECT
      gen_random_uuid()::text,
      substr(md5(random()::text), 1, 10),
      t.id,
      ${owner.id}::text,
      p,
      'Yük testi mesaj ' || p || ' — arama için istanbul ve kitap.',
      '<p>Yük testi mesaj ' || p || ' — arama için istanbul ve kitap.</p>',
      'Yük testi mesaj ' || p || ' — arama için istanbul ve kitap.',
      0, false,
      now(), now()
    FROM threads t
    CROSS JOIN generate_series(1, ${postsPerThread}) AS p
    WHERE t.title LIKE 'Yük testi%'
  `;

  await prisma.board.update({
    where: { id: board.id },
    data: {
      threadCount: { increment: insertedThreads },
      postCount: { increment: insertedPosts },
      lastPostAt: new Date(),
    },
  });

  console.warn(
    `Inserted ${insertedThreads} threads and ${insertedPosts} posts in ${Math.round(
      (Date.now() - started) / 1000,
    )}s. Clean with LOAD_CLEAN=1 pnpm --filter @netmekan/db seed:load.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error("Load seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
