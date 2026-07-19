const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  await prisma.transaction.deleteMany();
  await prisma.withdrawal.deleteMany();
  await prisma.advancePayout.deleteMany();
  await prisma.sale.deleteMany();
  await prisma.user.deleteMany();

  const john = await prisma.user.create({
    data: { name: 'John Doe', email: 'john_doe@example.com' },
  });

  // Matches the assignment's worked example: 3 pending sales of ₹40 each on brand_1
  await prisma.sale.createMany({
    data: [
      { userId: john.id, brand: 'brand_1', earning: 40, status: 'pending' },
      { userId: john.id, brand: 'brand_1', earning: 40, status: 'pending' },
      { userId: john.id, brand: 'brand_1', earning: 40, status: 'pending' },
    ],
  });

  console.log('Seeded user:', john);
  console.log('Seeded 3 pending sales of ₹40 each for brand_1.');
  console.log('\nNext steps to reproduce the assignment example:');
  console.log('  1. POST /api/admin/jobs/advance-payout            -> advances 10% each (₹4x3 = ₹12)');
  console.log('  2. Reconcile one sale as rejected, two as approved -> final payout ₹68');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
