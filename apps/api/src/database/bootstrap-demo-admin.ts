import { PrismaClient } from '@prisma/client';
import { PasswordService } from '../modules/auth/services/password.service.js';

const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;
const EXPECTED_ORGANIZATION_SLUG = 'eventpulse-demo';

function required(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

async function main(): Promise<void> {
  const databaseUrl = required('BOOTSTRAP_DATABASE_URL');
  const email = required('BOOTSTRAP_MEMBER_EMAIL').toLowerCase();
  const password = process.env.BOOTSTRAP_MEMBER_PASSWORD;
  const displayName = required('BOOTSTRAP_MEMBER_DISPLAY_NAME');
  const organizationSlug = required('BOOTSTRAP_ORGANIZATION_SLUG').toLowerCase();

  if (organizationSlug !== EXPECTED_ORGANIZATION_SLUG) {
    throw new Error('Bootstrap refused: this script only targets eventpulse-demo.');
  }

  if (password === undefined || password.length === 0) {
    throw new Error('Missing required environment variable: BOOTSTRAP_MEMBER_PASSWORD');
  }

  if (!/^postgres(ql)?:\/\//.test(databaseUrl)) {
    throw new Error('BOOTSTRAP_DATABASE_URL must be a PostgreSQL connection URL.');
  }

  if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error(
      `Password must contain between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 320) {
    throw new Error('Invalid member email address.');
  }

  if (displayName.length === 0 || displayName.length > 150) {
    throw new Error('Display name must contain between 1 and 150 characters.');
  }

  const prisma = new PrismaClient({
    datasources: {
      db: { url: databaseUrl },
    },
  });

  try {
    await prisma.$connect();

    const passwordHash = await new PasswordService().hash(password);

    const result = await prisma.$transaction(
      async (tx) => {
        const organization = await tx.organization.findUnique({
          where: { slug: organizationSlug },
        });

        if (!organization) {
          throw new Error('Bootstrap refused: target organization was not found.');
        }

        const existingUser = await tx.user.findUnique({
          where: { email },
        });

        if (existingUser) {
          throw new Error('Bootstrap refused: this email already belongs to a user.');
        }

        const user = await tx.user.create({
          data: {
            email,
            passwordHash,
            displayName,
            isActive: true,
          },
        });

        await tx.membership.create({
          data: {
            userId: user.id,
            organizationId: organization.id,
            role: 'ADMIN',
            status: 'ACTIVE',
          },
        });

        return {
          userId: user.id,
          email: user.email,
          organizationId: organization.id,
          organizationName: organization.name,
          organizationSlug: organization.slug,
        };
      },
      {
        isolationLevel: 'Serializable',
        maxWait: 5_000,
        timeout: 15_000,
      },
    );

    console.log('Demo ADMIN account created successfully.');
    console.log(`Email: ${result.email}`);
    console.log(`Role: ADMIN`);
    console.log(`Organization: ${result.organizationName}`);
    console.log(`Organization slug: ${result.organizationSlug}`);
    console.log(`User ID: ${result.userId}`);
    console.log(`Organization ID: ${result.organizationId}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  if (
    error instanceof Error &&
    error.message.startsWith('Bootstrap refused:')
  ) {
    console.error(error.message);
  } else {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String(error.code)
        : undefined;

    console.error('Bootstrap failed. Check the database connection and input values.');
    if (code) console.error(`Error code: ${code}`);
  }

  process.exitCode = 1;
});
