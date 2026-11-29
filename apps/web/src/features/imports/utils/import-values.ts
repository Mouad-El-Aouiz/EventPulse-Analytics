import type { DuplicateStrategy, ImportStatus, ImportType } from '@/types/domain';

export const IMPORT_TYPES: ImportType[] = ['PARTICIPANTS', 'REGISTRATIONS', 'CHECKINS', 'PAYMENTS'];

export const IMPORT_STATUSES: ImportStatus[] = ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'];

export const DUPLICATE_STRATEGIES: DuplicateStrategy[] = ['SKIP', 'UPDATE', 'ERROR'];

export const DUPLICATE_STRATEGY_DESCRIPTIONS: Record<DuplicateStrategy, string> = {
  SKIP: 'Les lignes déjà présentes sont ignorées sans erreur.',
  UPDATE: 'Les enregistrements existants sont mis à jour avec les valeurs du fichier.',
  ERROR: 'Les lignes déjà présentes sont comptées comme erreurs dans le rapport.',
};

export const IMPORT_COLUMNS: Record<
  ImportType,
  { required: readonly string[]; optional: readonly string[] }
> = {
  PARTICIPANTS: {
    required: ['first_name', 'last_name', 'email'],
    optional: ['phone', 'country', 'region', 'city', 'birth_year', 'gender'],
  },
  REGISTRATIONS: {
    required: ['email', 'ticket', 'status'],
    optional: ['registered_at', 'source', 'source_detail', 'first_name', 'last_name'],
  },
  CHECKINS: {
    required: ['email', 'checked_in_at'],
    optional: ['first_name', 'last_name'],
  },
  PAYMENTS: {
    required: ['type', 'amount', 'status'],
    optional: [
      'email',
      'registration_id',
      'booth_reservation_id',
      'paid_at',
      'first_name',
      'last_name',
    ],
  },
};

export const DELIMITER_LABELS: Record<',' | ';', string> = {
  ',': 'Virgule (,)',
  ';': 'Point-virgule (;)',
};
