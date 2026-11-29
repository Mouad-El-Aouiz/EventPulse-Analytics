import { ChevronDown, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface LoadMoreFooterProps {
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  onLoadMore: () => void;
  loadedCount: number;
  itemLabel: string;
}

export function LoadMoreFooter({
  hasNextPage,
  isFetchingNextPage,
  onLoadMore,
  loadedCount,
  itemLabel,
}: LoadMoreFooterProps) {
  return (
    <div className="flex flex-col items-center gap-2 border-t border-border pt-4">
      <p className="text-xs text-muted-foreground" role="status" aria-live="polite">
        {loadedCount} {itemLabel}
        {loadedCount === 1 ? '' : 's'} affiché{loadedCount === 1 ? '' : 's'}
      </p>
      {hasNextPage ? (
        <Button
          variant="secondary"
          onClick={onLoadMore}
          loading={isFetchingNextPage}
          icon={<ChevronDown className="size-4" />}
        >
          {isFetchingNextPage ? 'Chargement…' : 'Charger la suite'}
        </Button>
      ) : (
        <p className="text-xs text-muted-foreground">Fin de la liste.</p>
      )}
    </div>
  );
}

export function InlineLoading({ label }: { label: string }) {
  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
      <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
      {label}
    </p>
  );
}
