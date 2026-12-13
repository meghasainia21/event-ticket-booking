/**
 * Seeds demo data: one admin, one demo user and 12 upcoming events.
 *
 *   npm run seed
 *
 * Credentials come from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD. Outside production a documented
 * DEMO fallback is used so the app works out of the box; in production the seed refuses to run
 * without explicit credentials (no hard-coded production secrets).
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const isProd = process.env.NODE_ENV === 'production';

const DEMO_ADMIN = { email: 'admin@example.com', password: 'Admin@12345' };
const DEMO_USER = { email: 'user@example.com', password: 'User@12345' };

function createClient(): PrismaClient {
  const url = new URL(process.env.DATABASE_URL ?? '');
  const schema = url.searchParams.get('schema') ?? undefined;
  url.searchParams.delete('schema');
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: url.toString() }, schema ? { schema } : undefined),
  });
}

const day = 24 * 60 * 60 * 1000;
const at = (daysFromNow: number, hour: number) => {
  const d = new Date(Date.now() + daysFromNow * day);
  d.setUTCHours(hour, 0, 0, 0);
  return d;
};
const img = (seed: string) => `https://picsum.photos/seed/${seed}/800/500`;

const events = [
  {
    code: 'CONC-AURORA',
    name: 'Aurora Live: World Tour',
    category: 'concert',
    venue: 'Jawaharlal Nehru Stadium, Delhi',
    ticketPrice: 2499,
    seatsAvailable: 500,
    startsAt: at(12, 13),
    description:
      'An unforgettable night of synth-pop and light shows from the chart-topping band on their sold-out world tour.',
  },
  {
    code: 'CONC-JAZZ',
    name: 'Midnight Jazz Sessions',
    category: 'concert',
    venue: 'Blue Frog, Mumbai',
    ticketPrice: 899,
    seatsAvailable: 80,
    startsAt: at(5, 15),
    description:
      'Intimate late-night jazz with a rotating cast of Mumbai’s finest players. Standing room and tables.',
  },
  {
    code: 'CONC-SUNBURN',
    name: 'Sunset Electronic Festival',
    category: 'concert',
    venue: 'Vagator Beach, Goa',
    ticketPrice: 3999,
    seatsAvailable: 1200,
    startsAt: at(35, 12),
    description: 'Three stages, sixteen DJs and a sunset set on the beach. 18+ event.',
  },
  {
    code: 'SPRT-IPL-FINAL',
    name: 'City Premier League Final',
    category: 'sports',
    venue: 'Wankhede Stadium, Mumbai',
    ticketPrice: 1500,
    seatsAvailable: 300,
    startsAt: at(9, 14),
    description: 'The two best teams of the season fight for the trophy in a floodlit final.',
  },
  {
    code: 'SPRT-MARATHON',
    name: 'Riverfront Half Marathon',
    category: 'sports',
    venue: 'Sabarmati Riverfront, Ahmedabad',
    ticketPrice: 600,
    seatsAvailable: 2000,
    startsAt: at(20, 0),
    description:
      'A flat, fast 21 km course along the river. Chip timing, medals and breakfast included.',
  },
  {
    code: 'SPRT-KABADDI',
    name: 'Pro Kabaddi Semi-Final',
    category: 'sports',
    venue: 'EKA Arena, Ahmedabad',
    ticketPrice: 750,
    seatsAvailable: 150,
    startsAt: at(15, 13),
    description: 'High-intensity semi-final action from the pro kabaddi league.',
  },
  {
    code: 'THTR-HAMLET',
    name: 'Hamlet — A Modern Staging',
    category: 'theatre',
    venue: 'Prithvi Theatre, Mumbai',
    ticketPrice: 700,
    seatsAvailable: 120,
    startsAt: at(7, 14),
    description: 'Shakespeare’s tragedy reimagined with a contemporary cast and a minimalist set.',
  },
  {
    code: 'THTR-MUSICAL',
    name: 'The Phantom of the Opera',
    category: 'theatre',
    venue: 'NCPA Jamshed Bhabha Theatre, Mumbai',
    ticketPrice: 3200,
    seatsAvailable: 40,
    startsAt: at(18, 14),
    description: 'The legendary musical returns with a full orchestra. Very limited seats.',
  },
  {
    code: 'THTR-COMEDY',
    name: 'Stand-Up Saturday',
    category: 'theatre',
    venue: 'Canvas Laugh Club, Pune',
    ticketPrice: 500,
    seatsAvailable: 60,
    startsAt: at(3, 15),
    description: 'Five of the country’s sharpest comedians in one evening of stand-up.',
  },
  {
    code: 'CONF-DEVSUMMIT',
    name: 'India Dev Summit 2027',
    category: 'conference',
    venue: 'Bangalore International Centre',
    ticketPrice: 5500,
    seatsAvailable: 400,
    startsAt: at(45, 4),
    description:
      'Two days of talks on cloud, AI and developer tooling from engineers at leading companies.',
  },
  {
    code: 'CONF-STARTUP',
    name: 'Founders & Funders Meetup',
    category: 'conference',
    venue: 'T-Hub, Hyderabad',
    ticketPrice: 1200,
    seatsAvailable: 100,
    startsAt: at(25, 5),
    description: 'Pitch sessions, panels and networking for early-stage founders and investors.',
  },
  {
    code: 'CONF-DESIGN',
    name: 'Design Systems Day',
    category: 'conference',
    venue: 'Taj Lands End, Mumbai',
    ticketPrice: 2800,
    seatsAvailable: 5,
    startsAt: at(30, 4),
    description: 'A one-day deep dive into design systems at scale. Almost sold out!',
  },
];

async function main() {
  const prisma = createClient();
  const adminEmail = process.env.SEED_ADMIN_EMAIL || (isProd ? '' : DEMO_ADMIN.email);
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || (isProd ? '' : DEMO_ADMIN.password);
  if (!adminEmail || !adminPassword) {
    throw new Error('Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD to seed an admin in production.');
  }
  const rounds = Number(process.env.BCRYPT_ROUNDS ?? 12);

  await prisma.user.upsert({
    where: { email: adminEmail.toLowerCase() },
    update: {},
    create: {
      name: 'Admin',
      email: adminEmail.toLowerCase(),
      passwordHash: await bcrypt.hash(adminPassword, rounds),
      role: 'ADMIN',
    },
  });

  if (!isProd) {
    await prisma.user.upsert({
      where: { email: DEMO_USER.email },
      update: {},
      create: {
        name: 'Demo User',
        email: DEMO_USER.email,
        passwordHash: await bcrypt.hash(DEMO_USER.password, rounds),
        role: 'USER',
      },
    });
  }

  for (const e of events) {
    // `update: {}` keeps re-runs idempotent and never resets seats that real bookings have consumed.
    await prisma.event.upsert({
      where: { code: e.code },
      update: {},
      create: { ...e, imageUrl: img(e.code) },
    });
  }

  console.log(
    `Seeded admin (${adminEmail}) ${isProd ? '' : '+ demo user '}and ${events.length} events.`,
  );
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
