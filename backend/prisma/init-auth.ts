import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

async function main() {
  const prisma = new PrismaClient();
  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "Auth" (
        "id" TEXT NOT NULL DEFAULT (gen_random_uuid())::text,
        "username" TEXT NOT NULL,
        "password" TEXT NOT NULL,
        "role" TEXT NOT NULL DEFAULT 'ADMIN',
        "active" BOOLEAN NOT NULL DEFAULT true,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "Auth_pkey" PRIMARY KEY ("id"),
        CONSTRAINT "Auth_role_check" CHECK ("role" IN ('ADMIN', 'PIC Barat', 'PIC Utara'))
      );
    `);

    await prisma.$executeRawUnsafe(`
      ALTER TABLE "Auth" DROP CONSTRAINT IF EXISTS "Auth_role_check";
    `);

    await prisma.$executeRawUnsafe(`
      ALTER TABLE "Auth"
      ADD CONSTRAINT "Auth_role_check"
      CHECK ("role" IN ('ADMIN', 'PIC Barat', 'PIC Utara'));
    `);

    await prisma.$executeRawUnsafe(`
      CREATE UNIQUE INDEX IF NOT EXISTS "Auth_username_key" ON "Auth"("username");
    `);

    await prisma.$executeRawUnsafe(`
      ALTER TABLE "Auth" ENABLE ROW LEVEL SECURITY;
    `);

    const count = await prisma.auth.count();
    if (count === 0) {
      const username = process.env.ADMIN_USERNAME ?? 'admin';
      const password = process.env.ADMIN_PASSWORD ?? 'broadcast';
      await prisma.auth.create({
        data: {
          username,
          password,
          role: 'ADMIN',
          active: true,
        },
      });
      console.log(`Seeded initial Auth user: ${username}`);
    } else {
      console.log(`Auth table already has ${count} user(s).`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Failed to initialize Auth table:', err);
  process.exit(1);
});
