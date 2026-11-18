import { LoaderCircle } from 'lucide-react';
import { Card, Container } from './ui';

export function LoadingState({ label = 'Loading page' }: { label?: string }) {
  return (
    <div role="status" className="grid gap-5">
      <span className="flex items-center gap-3 font-medium">
        <LoaderCircle
          className="motion-safe:animate-spin text-accent"
          size={20}
          aria-hidden="true"
        />
        {label}
      </span>
      <Card className="grid gap-3 p-6" aria-hidden="true">
        <div className="skeleton h-5 w-2/5" />
        <div className="skeleton h-3 w-4/5" />
        <div className="skeleton h-3 w-3/5" />
      </Card>
    </div>
  );
}

export function PageLoading() {
  return (
    <Container className="section-space">
      <div className="mx-auto max-w-lg">
        <LoadingState />
      </div>
    </Container>
  );
}
