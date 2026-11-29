export function AnalyticsNoOrganization() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <p className="text-sm text-danger" role="alert">
        Aucune organisation active n’est disponible pour ce compte.
      </p>
    </div>
  );
}
