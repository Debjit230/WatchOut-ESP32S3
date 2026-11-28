import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

const HeroScene = lazy(() => import('@/components/three/HeroScene'));

export function NotFound() {
  return (
    <main className="relative flex min-h-screen items-center justify-center px-4">
      <Suspense fallback={null}>
        <HeroScene className="opacity-35" />
      </Suspense>
      <Card className="max-w-md text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-primary">404</p>
        <h1 className="mt-2 text-2xl font-bold text-text">Page Not Found</h1>
        <p className="mt-2 text-sm text-muted">
          The page you are looking for does not exist.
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

export default NotFound;
