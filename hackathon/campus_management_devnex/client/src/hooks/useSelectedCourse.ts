import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Course } from '@/types';

/**
 * Syncs ?course=<id> in URL search params and falls back to the first course.
 */
export function useSelectedCourse(courses: Course[]) {
  const [searchParams, setSearchParams] = useSearchParams();

  const rawParam = searchParams.get('course');

  const selectedCourse = useMemo(() => {
    if (courses.length === 0) return null;
    if (rawParam) {
      const parsedId = Number(rawParam);
      const match = courses.find((c) => c.id === parsedId);
      if (match) return match;
    }
    return courses[0];
  }, [courses, rawParam]);

  const setSelectedCourseId = useCallback(
    (courseId: number) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('course', String(courseId));
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  return {
    selectedCourseId: selectedCourse?.id ?? 0,
    selectedCourse,
    setSelectedCourseId,
  };
}
