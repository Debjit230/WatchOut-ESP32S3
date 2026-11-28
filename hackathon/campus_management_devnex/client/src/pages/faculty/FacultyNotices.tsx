import { useQuery } from '@tanstack/react-query';
import { api } from '@/api';
import { NoticeList } from '@/components/notices/NoticeList';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAuth } from '@/context/AuthContext';

function NoticesSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-14 w-full" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
      <Skeleton className="h-28 w-full" />
    </div>
  );
}

/**
 * Read-only faculty notice board showing ALL + FACULTY non-expired notices.
 */
export function FacultyNotices() {
  const { user, session } = useAuth();
  const facultyId = session?.profileId ?? 0;

  const noticesQuery = useQuery({
    queryKey: ['faculty', 'notices', facultyId],
    queryFn: () => api.getNotices('FACULTY'),
    enabled: facultyId > 0,
  });

  if (noticesQuery.isLoading) {
    return <NoticesSkeleton />;
  }

  if (noticesQuery.isError) {
    return (
      <Card className="mx-auto max-w-lg text-center">
        <p className="text-base font-semibold text-danger">Unable to load notices</p>
        <p className="mt-1 text-sm text-muted">
          {noticesQuery.error instanceof Error
            ? noticesQuery.error.message
            : 'Please try again.'}
        </p>
        <div className="mt-4 flex justify-center">
          <Button variant="primary" onClick={() => noticesQuery.refetch()}>
            Try again
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <NoticeList
      notices={noticesQuery.data ?? []}
      userId={user?.id}
      emptyDescription="There are no active announcements for faculty right now."
    />
  );
}

export default FacultyNotices;
