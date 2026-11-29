const ROOT = 'payments';

export const paymentKeys = {
  root: (organizationId: string) => [ROOT, organizationId] as const,
  transactions: (organizationId: string) =>
    [...paymentKeys.root(organizationId), 'transactions'] as const,
  transactionLists: (organizationId: string) =>
    [...paymentKeys.transactions(organizationId), 'list'] as const,
  transactionList: (organizationId: string, query: object) =>
    [...paymentKeys.transactionLists(organizationId), query] as const,
  transactionDetails: (organizationId: string) =>
    [...paymentKeys.transactions(organizationId), 'detail'] as const,
  transactionDetail: (organizationId: string, transactionId: string) =>
    [...paymentKeys.transactionDetails(organizationId), transactionId] as const,
  refunds: (organizationId: string) => [...paymentKeys.root(organizationId), 'refunds'] as const,
  refundLists: (organizationId: string) =>
    [...paymentKeys.refunds(organizationId), 'list'] as const,
  refundList: (organizationId: string, query: object) =>
    [...paymentKeys.refundLists(organizationId), query] as const,
  refundDetails: (organizationId: string) =>
    [...paymentKeys.refunds(organizationId), 'detail'] as const,
  refundDetail: (organizationId: string, refundId: string) =>
    [...paymentKeys.refundDetails(organizationId), refundId] as const,
};
