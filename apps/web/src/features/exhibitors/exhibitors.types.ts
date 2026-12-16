export interface ExhibitorView {
  id: string;
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  website: string | null;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export type BoothStatus = 'AVAILABLE' | 'RESERVED' | 'UNAVAILABLE';
export type ReservationStatus = 'ACTIVE' | 'RELEASED';

export interface BoothView {
  id: string;
  eventId: string;
  code: string;
  zone: string | null;
  areaSqm: string | null;
  status: BoothStatus;
  priceAmount: string | null;
  currency: string;
  createdAt: string;
  updatedAt: string;
}

export interface BoothReservationView {
  id: string;
  eventId: string;
  boothId: string;
  exhibitorId: string;
  status: ReservationStatus;
  priceAmount: string | null;
  currency: string;
  reservedAt: string;
  releasedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExhibitorWritePayload {
  name: string;
  contactName?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  description?: string | null;
}

export interface BoothWritePayload {
  code: string;
  zone?: string | null;
  areaSqm?: string | null;
  status?: BoothStatus;
  priceAmount?: string | null;
}

export interface ReservationWritePayload {
  boothId: string;
  exhibitorId: string;
  priceAmount?: string | null;
}
