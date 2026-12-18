
import {
  Prisma,
  PrismaClient,
  type Event,
  type Participant,
  type Ticket,
  type Registration,
  type Transaction,
  type Exhibitor,
  type Booth,
} from '@prisma/client';

const ORGANIZATION_SLUG = 'eventpulse-demo';
const RECRUITER_EMAIL = 'recruiter.demo@eventpulse.test';
const SEED_MARKER = '[EVENTPULSE_DEMO_SEED_V1]';

const DATABASE_URL = process.env.BOOTSTRAP_DATABASE_URL?.trim();
const DRY_RUN = process.argv.includes('--dry-run');

type CreatedRegistration = {
  record: Registration;
  eventIndex: number;
  participantIndex: number;
  ticketPrice: Prisma.Decimal;
};

function getAt<T>(
  items: readonly T[],
  index: number,
  description: string,
): T {
  const item = items[index];

  if (item === undefined) {
    throw new Error(`Missing ${description} at index ${index}.`);
  }

  return item;
}

function assertEnvironment(): void {
  if (!DATABASE_URL || !/^postgres(ql)?:\/\//.test(DATABASE_URL)) {
    throw new Error('BOOTSTRAP_DATABASE_URL must be a PostgreSQL URL.');
  }

  if (!DRY_RUN && process.env.CONFIRM_DEMO_SEED !== 'YES') {
    throw new Error('Execution refused. Set CONFIRM_DEMO_SEED=YES to confirm.');
  }
}

function log(message: string): void {
  console.log(`[demo-seed] ${message}`);
}

async function main(): Promise<void> {
  assertEnvironment();

  const prisma = new PrismaClient({
    datasources: { db: { url: DATABASE_URL } },
  });

  try {
    await prisma.$connect();

    const organization = await prisma.organization.findUnique({
      where: { slug: ORGANIZATION_SLUG },
    });

    if (!organization) {
      throw new Error('Target demo organization was not found.');
    }

    const recruiter = await prisma.user.findUnique({
      where: { email: RECRUITER_EMAIL },
    });

    if (!recruiter || !recruiter.isActive) {
      throw new Error('Active recruiter demo account was not found.');
    }

    const membership = await prisma.membership.findFirst({
      where: {
        organizationId: organization.id,
        userId: recruiter.id,
        role: 'EVENT_MANAGER',
        status: 'ACTIVE',
      },
    });

    if (!membership) {
      throw new Error('Active EVENT_MANAGER membership was not found.');
    }

    const existingSeedEvents = await prisma.event.count({
      where: {
        organizationId: organization.id,
        description: { contains: SEED_MARKER },
      },
    });

    if (existingSeedEvents > 0) {
      throw new Error(
        `Seed marker already exists (${existingSeedEvents} event(s)). Refusing to duplicate data.`,
      );
    }

    const firstNames = [
      'Adam', 'Sara', 'Youssef', 'Lina', 'Mehdi',
      'Salma', 'Omar', 'Nour', 'Amine', 'Imane',
      'Anas', 'Meryem', 'Hamza', 'Aya', 'Rayan',
      'Khadija', 'Ilyas', 'Hiba', 'Zakaria', 'Maha',
      'Bilal', 'Sofia', 'Karim', 'Ghita', 'Yassine',
      'Ines', 'Taha', 'Nadia', 'Sami', 'Farah',
    ];

    const lastNames = [
      'Alaoui', 'Bennani', 'El Idrissi', 'Amrani', 'Tazi',
      'Fassi', 'Berrada', 'Chraibi', 'Naciri', 'Lahlou',
    ];

    const participantEmails = firstNames.map(
      (_, index) =>
        `participant.${String(index + 1).padStart(2, '0')}@demo.eventpulse.test`,
    );

    const existingParticipants = await prisma.participant.count({
      where: {
        organizationId: organization.id,
        email: { in: participantEmails },
      },
    });

    if (existingParticipants > 0) {
      throw new Error(
        `Found ${existingParticipants} existing seed participant email(s). Refusing to continue.`,
      );
    }

    const now = new Date();
    const hour = 60 * 60 * 1000;
    const day = 24 * hour;

    const eventDefinitions = [
      {
        name: 'Casablanca Tech Summit',
        type: 'CONFERENCE' as const,
        status: 'COMPLETED' as const,
        startAt: new Date(now.getTime() - 14 * day),
        endAt: new Date(now.getTime() - 14 * day + 8 * hour),
        location: 'Casablanca, Morocco',
        description: 'A technology and innovation summit.',
      },
      {
        name: 'Morocco Business Expo',
        type: 'TRADE_SHOW' as const,
        status: 'ONGOING' as const,
        startAt: new Date(now.getTime() - hour),
        endAt: new Date(now.getTime() + 6 * hour),
        location: 'Casablanca, Morocco',
        description: 'A business and exhibition event.',
      },
      {
        name: 'Digital Innovation Forum',
        type: 'WORKSHOP' as const,
        status: 'PUBLISHED' as const,
        startAt: new Date(now.getTime() + 30 * day),
        endAt: new Date(now.getTime() + 30 * day + 2 * day),
        location: 'Rabat, Morocco',
        description: 'An upcoming forum on digital innovation.',
      },
    ];

    const plannedCounts = {
      events: 3,
      participants: 30,
      registrations: 25,
      checkIns: 15,
      ticketTransactions: 25,
      exhibitors: 3,
      booths: 4,
      reservations: 3,
      boothTransactions: 3,
      refunds: 2,
    };

    log(`Organization: ${organization.name} (${organization.slug})`);
    log(`Recruiter: ${recruiter.email}`);
    log(`Membership: ${membership.id}`);
    log(`Planned records: ${JSON.stringify(plannedCounts)}`);

    if (DRY_RUN) {
      log('DRY RUN: no database records were created or modified.');
      return;
    }

    // All writes are isolated in one serializable transaction.
    // This script intentionally bypasses application services and their audit events.
    await prisma.$transaction(
      async (tx) => {
        const events: Event[] = [];

        for (const definition of eventDefinitions) {
          const event = await tx.event.create({
            data: {
              organizationId: organization.id,
              managerMembershipId: membership.id,
              name: definition.name,
              type: definition.type,
              status: definition.status,
              startAt: definition.startAt,
              endAt: definition.endAt,
              timezone: 'Africa/Casablanca',
              location: definition.location,
              description: `${SEED_MARKER} ${definition.description}`,
              checkInOpensOffsetMinutes: -120,
              checkInClosesOffsetMinutes: 120,
            },
          });

          events.push(event);
        }

        const ticketDefinitions = [
          { name: 'Standard Pass', price: '149.00' },
          { name: 'Premium Pass', price: '299.00' },
        ];

        const tickets: Ticket[] = [];

        for (const event of events) {
          for (const definition of ticketDefinitions) {
            const ticket = await tx.ticket.create({
              data: {
                organizationId: organization.id,
                eventId: event.id,
                name: definition.name,
                priceAmount: new Prisma.Decimal(definition.price),
                currency: 'EUR',
              },
            });

            tickets.push(ticket);
          }
        }

        const participants: Participant[] = [];

        for (let index = 0; index < firstNames.length; index += 1) {
          const participant = await tx.participant.create({
            data: {
              organizationId: organization.id,
              firstName: getAt(firstNames, index, 'first name'),
              lastName: getAt(
                lastNames,
                index % lastNames.length,
                'last name',
              ),
              email: getAt(participantEmails, index, 'participant email'),
              country: 'MA',
              city: index % 2 === 0 ? 'Casablanca' : 'Rabat',
            },
          });

          participants.push(participant);
        }

        // 8 registrations for event 1, 10 for event 2, 7 for event 3.
        const registrationCounts = [8, 10, 7];
        const registrations: CreatedRegistration[] = [];
        let participantIndex = 0;

        for (let eventIndex = 0; eventIndex < events.length; eventIndex += 1) {
          const event = getAt(events, eventIndex, 'event');
          const registrationCount = getAt(
            registrationCounts,
            eventIndex,
            'registration count',
          );

          for (let index = 0; index < registrationCount; index += 1) {
            const participant = getAt(
              participants,
              participantIndex,
              'participant',
            );

            const ticket = getAt(
              tickets,
              eventIndex * 2 + (index % 2),
              'ticket',
            );

            const registration = await tx.registration.create({
              data: {
                organizationId: organization.id,
                eventId: event.id,
                participantId: participant.id,
                ticketId: ticket.id,
                status: 'CONFIRMED',
                source: 'MANUAL',
              },
            });

            registrations.push({
              record: registration,
              eventIndex,
              participantIndex,
              ticketPrice: ticket.priceAmount,
            });

            participantIndex += 1;
          }
        }

        const ticketTransactions: Transaction[] = [];

        for (let index = 0; index < registrations.length; index += 1) {
          const registration = getAt(
            registrations,
            index,
            'registration for transaction',
          );

          const status: 'PAID' | 'PENDING' | 'FAILED' | 'CANCELLED' =
            index < 18
              ? 'PAID'
              : index < 22
                ? 'PENDING'
                : index < 24
                  ? 'FAILED'
                  : 'CANCELLED';

          const event = getAt(
            events,
            registration.eventIndex,
            'event for transaction',
          );

          const transaction = await tx.transaction.create({
            data: {
              organizationId: organization.id,
              eventId: event.id,
              type: 'TICKET',
              status,
              amount: registration.ticketPrice,
              currency: 'EUR',
              registrationId: registration.record.id,
              paidAt: status === 'PAID' ? now : null,
            },
          });

          ticketTransactions.push(transaction);
        }

        // One partial refund and one full refund.
        const partialRefundTransaction = getAt(
          ticketTransactions,
          0,
          'transaction for partial refund',
        );

        const fullRefundTransaction = getAt(
          ticketTransactions,
          1,
          'transaction for full refund',
        );

        await tx.refund.create({
          data: {
            organizationId: organization.id,
            transactionId: partialRefundTransaction.id,
            amount: new Prisma.Decimal('25.00'),
            currency: 'EUR',
            reason: 'Partial refund - demo scenario',
            createdByUserId: recruiter.id,
          },
        });

        await tx.transaction.update({
          where: { id: partialRefundTransaction.id },
          data: { status: 'PARTIALLY_REFUNDED' },
        });

        await tx.refund.create({
          data: {
            organizationId: organization.id,
            transactionId: fullRefundTransaction.id,
            amount: fullRefundTransaction.amount,
            currency: 'EUR',
            reason: 'Full refund - demo scenario',
            createdByUserId: recruiter.id,
          },
        });

        await tx.transaction.update({
          where: { id: fullRefundTransaction.id },
          data: { status: 'REFUNDED' },
        });

        // Valid check-ins: 8 for the completed event, 7 for the ongoing event.
        for (let index = 0; index < 15; index += 1) {
          const registration = getAt(
            registrations,
            index,
            'registration for check-in',
          );

          const event = getAt(
            events,
            registration.eventIndex,
            'event for check-in',
          );

          const participant = getAt(
            participants,
            registration.participantIndex,
            'participant for check-in',
          );

          const checkedInAt =
            registration.eventIndex === 0
              ? new Date(event.startAt.getTime() + hour)
              : new Date(now.getTime() - 30 * 60 * 1000);

          await tx.checkIn.create({
            data: {
              organizationId: organization.id,
              eventId: event.id,
              participantId: participant.id,
              registrationId: registration.record.id,
              status: 'VALID',
              reason: null,
              source: 'MANUAL',
              checkedInAt,
              createdByUserId: recruiter.id,
            },
          });
        }

        const exhibitorDefinitions = [
          {
            name: 'Atlas Digital Solutions',
            contactName: 'Nabil Karim',
            email: 'contact@atlas-demo.test',
          },
          {
            name: 'Maghreb Smart Systems',
            contactName: 'Salma Rami',
            email: 'contact@maghreb-demo.test',
          },
          {
            name: 'North Africa Tech',
            contactName: 'Yassine Amrani',
            email: 'contact@northafrica-demo.test',
          },
        ];

        const exhibitors: Exhibitor[] = [];

        for (const definition of exhibitorDefinitions) {
          const exhibitor = await tx.exhibitor.create({
            data: {
              organizationId: organization.id,
              ...definition,
              description: `${SEED_MARKER} Fictional demo exhibitor.`,
            },
          });

          exhibitors.push(exhibitor);
        }

        const boothDefinitions = [
          { code: 'A-01', zone: 'A', area: '12.00', price: '900.00' },
          { code: 'A-02', zone: 'A', area: '9.00', price: '700.00' },
          { code: 'B-01', zone: 'B', area: '15.00', price: '1200.00' },
          { code: 'B-02', zone: 'B', area: '9.00', price: '650.00' },
        ];

        const booths: Booth[] = [];
        const expoEvent = getAt(events, 1, 'business expo event');

        for (const definition of boothDefinitions) {
          const booth = await tx.booth.create({
            data: {
              organizationId: organization.id,
              eventId: expoEvent.id,
              code: definition.code,
              zone: definition.zone,
              areaSqm: new Prisma.Decimal(definition.area),
              priceAmount: new Prisma.Decimal(definition.price),
              currency: 'EUR',
              status: 'AVAILABLE',
            },
          });

          booths.push(booth);
        }

        for (let index = 0; index < 3; index += 1) {
          const booth = getAt(booths, index, 'booth for reservation');
          const exhibitor = getAt(
            exhibitors,
            index,
            'exhibitor for reservation',
          );

          const reservation = await tx.boothReservation.create({
            data: {
              organizationId: organization.id,
              eventId: expoEvent.id,
              boothId: booth.id,
              exhibitorId: exhibitor.id,
              status: 'ACTIVE',
              priceAmount: booth.priceAmount,
              currency: 'EUR',
              createdByUserId: recruiter.id,
            },
          });

          await tx.booth.update({
            where: { id: booth.id },
            data: { status: 'RESERVED' },
          });

          await tx.transaction.create({
            data: {
              organizationId: organization.id,
              eventId: expoEvent.id,
              type: 'BOOTH',
              status: index < 2 ? 'PAID' : 'PENDING',
              amount:
                reservation.priceAmount ?? new Prisma.Decimal('0.00'),
              currency: 'EUR',
              boothReservationId: reservation.id,
              paidAt: index < 2 ? now : null,
            },
          });
        }
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 5_000,
        timeout: 60_000,
      },
    );

    log('Demo data created successfully.');
    log('No existing records were deleted or modified.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : 'Demo seed failed unexpectedly.',
  );
  process.exitCode = 1;
});
