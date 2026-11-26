require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');

// Strip surrounding quotes if present (common when .env values are quoted)
const rawUrl = process.env.DATABASE_URL || '';
const cleanUrl = rawUrl.replace(/^"|"$/g, '');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: cleanUrl })
});

module.exports = prisma;
