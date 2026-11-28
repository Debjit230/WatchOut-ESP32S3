import { lazy, Suspense } from 'react';
import { Outlet, Route, Routes } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageTransition } from '@/components/layout/PageTransition';
import { RouteFallback } from '@/components/layout/RouteFallback';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { ProtectedRoute } from './ProtectedRoute';

// Lazy-loaded pages for route-level code splitting
const Home = lazy(() => import('@/pages/Home'));
const Login = lazy(() => import('@/pages/Login'));
const Forbidden = lazy(() => import('@/pages/Forbidden'));
const NotFound = lazy(() => import('@/pages/NotFound'));

// Student pages
const StudentDashboard = lazy(() => import('@/pages/student/StudentDashboard'));
const StudentAttendance = lazy(() => import('@/pages/student/StudentAttendance'));
const StudentResults = lazy(() => import('@/pages/student/StudentResults'));
const StudentNotices = lazy(() => import('@/pages/student/StudentNotices'));

// Faculty pages
const FacultyDashboard = lazy(() => import('@/pages/faculty/FacultyDashboard'));
const FacultyCourses = lazy(() => import('@/pages/faculty/FacultyCourses'));
const FacultyAttendance = lazy(() => import('@/pages/faculty/FacultyAttendance'));
const FacultyMarks = lazy(() => import('@/pages/faculty/FacultyMarks'));
const FacultyNotices = lazy(() => import('@/pages/faculty/FacultyNotices'));

// Admin pages
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard'));
const AdminStudents = lazy(() => import('@/pages/admin/AdminStudents'));
const AdminFaculty = lazy(() => import('@/pages/admin/AdminFaculty'));
const AdminCourses = lazy(() => import('@/pages/admin/AdminCourses'));
const AdminNotices = lazy(() => import('@/pages/admin/AdminNotices'));

function RouteGroupBoundary() {
  return (
    <ErrorBoundary>
      <Outlet />
    </ErrorBoundary>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        {/* Public routes */}
        <Route element={<RouteGroupBoundary />}>
          <Route
            path="/"
            element={
              <PageTransition>
                <Home />
              </PageTransition>
            }
          />
          <Route
            path="/login"
            element={
              <PageTransition>
                <Login />
              </PageTransition>
            }
          />
          <Route
            path="/forbidden"
            element={
              <PageTransition>
                <Forbidden />
              </PageTransition>
            }
          />
        </Route>

        {/* Student routes */}
        <Route element={<RouteGroupBoundary />}>
          <Route element={<ProtectedRoute allowedRoles={['STUDENT']} />}>
            <Route path="/student" element={<AppLayout />}>
              <Route index element={<StudentDashboard />} />
              <Route path="attendance" element={<StudentAttendance />} />
              <Route path="results" element={<StudentResults />} />
              <Route path="notices" element={<StudentNotices />} />
            </Route>
          </Route>
        </Route>

        {/* Faculty routes */}
        <Route element={<RouteGroupBoundary />}>
          <Route element={<ProtectedRoute allowedRoles={['FACULTY']} />}>
            <Route path="/faculty" element={<AppLayout />}>
              <Route index element={<FacultyDashboard />} />
              <Route path="courses" element={<FacultyCourses />} />
              <Route path="attendance" element={<FacultyAttendance />} />
              <Route path="marks" element={<FacultyMarks />} />
              <Route path="notices" element={<FacultyNotices />} />
            </Route>
          </Route>
        </Route>

        {/* Admin routes */}
        <Route element={<RouteGroupBoundary />}>
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route path="/admin" element={<AppLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="students" element={<AdminStudents />} />
              <Route path="faculty" element={<AdminFaculty />} />
              <Route path="courses" element={<AdminCourses />} />
              <Route path="notices" element={<AdminNotices />} />
            </Route>
          </Route>
        </Route>

        {/* Catch-all 404 */}
        <Route
          path="*"
          element={
            <PageTransition>
              <NotFound />
            </PageTransition>
          }
        />
      </Routes>
    </Suspense>
  );
}
