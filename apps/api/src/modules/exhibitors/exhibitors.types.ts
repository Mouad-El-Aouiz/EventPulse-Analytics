import type {
  Booth,
  BoothReservation,
  BoothStatus,
  Exhibitor,
  ReservationStatus,
} from '@prisma/client';

export interface ExhibitorView {
  id: string;
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface BoothView {
  id: string;
  eventId: string;
  code: string;
  zone: string | null;
  areaSqm: string | null;
  status: BoothStatus;
  priceAmount: string | null;
  currency: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface BoothReservationView {
  id: string;
  eventId: string;
  boothId: string;
  exhibitorId: string;
  status: ReservationStatus;
  priceAmount: string | null;
  currency: string;
  reservedAt: Date;
  releasedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExhibitorPage {
  items: Exhibitor[];
  nextCursor: string | null;
}

export interface BoothPage {
  items: Booth[];
  nextCursor: string | null;
}

export interface ReservationPage {
  items: BoothReservation[];
  nextCursor: string | null;
}
