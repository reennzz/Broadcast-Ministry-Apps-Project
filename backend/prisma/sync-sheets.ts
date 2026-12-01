import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { DashboardService } from '../src/dashboard/dashboard.service';

async function main() {
  const prisma = new PrismaClient();
  const dashboard = new DashboardService(prisma as never);
  const now = new Date();

  try {
    const result = await dashboard.syncFromSpreadsheet(
      now.getFullYear(),
      now.getMonth() + 1,
    );
    console.log('Sync completed:', JSON.stringify(result.stats, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Sync failed:', err);
  process.exit(1);
});
