import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

const HeroScene = lazy(() => import('@/components/three/HeroScene'));

export function Forbidden() {
  return (
    <main className="relative flex min-h-screen items-center justify-center px-4">
      <Suspense fallback={null}>
        <HeroScene className="opacity-35" />
      </Suspense>
      <Card className="max-w-md text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-danger/40 bg-danger/15 text-danger">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-widest text-danger">403 Forbidden</p>
        <h1 className="mt-2 text-2xl font-bold text-text">Access Denied</h1>
        <p className="mt-2 text-sm text-muted">
          Your account role does not have permission to view this page.
        </p>
        <div className="mt-6 flex justify-center">
          <Link to="/">
            <Button variant="primary">Go Home</Button>
          </Link>
        </div>
      </Card>
    </main>
  );
}

export default Forbidden;
