import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth, homeFor } from './lib/auth.jsx';
import AppShell from './components/AppShell.jsx';
import { Loading } from './components/ui.jsx';
import Landing from './pages/public/Landing.jsx';
import { Login, Register, ForgotPassword } from './pages/public/Auth.jsx';

const MemberDashboard = lazy(() => import('./pages/member/Dashboard.jsx'));
const LogMeal = lazy(() => import('./pages/member/LogMeal.jsx'));
const MealHistory = lazy(() => import('./pages/member/MealHistory.jsx'));
const DietPlan = lazy(() => import('./pages/member/DietPlan.jsx'));
const Workout = lazy(() => import('./pages/member/Workout.jsx'));
const Progress = lazy(() => import('./pages/member/Progress.jsx'));
const Attendance = lazy(() => import('./pages/member/Attendance.jsx'));
const Chat = lazy(() => import('./pages/member/Chat.jsx'));
const Files = lazy(() => import('./pages/member/Files.jsx'));
const Profile = lazy(() => import('./pages/member/Profile.jsx'));
const Onboarding = lazy(() => import('./pages/member/Onboarding.jsx'));

const CoachDashboard = lazy(() => import('./pages/staff/Dashboard.jsx'));
const Members = lazy(() => import('./pages/staff/Members.jsx'));
const MemberDetail = lazy(() => import('./pages/staff/MemberDetail.jsx'));
const Approvals = lazy(() => import('./pages/staff/Approvals.jsx'));
const DietEditor = lazy(() => import('./pages/staff/DietEditor.jsx'));
const WorkoutEditor = lazy(() => import('./pages/staff/WorkoutEditor.jsx'));
const Risk = lazy(() => import('./pages/staff/Risk.jsx'));
const Outreach = lazy(() => import('./pages/staff/Outreach.jsx'));
const CheckInDesk = lazy(() => import('./components/CheckInDesk.jsx'));

const OwnerDashboard = lazy(() => import('./pages/owner/Dashboard.jsx'));
const Users = lazy(() => import('./pages/owner/Users.jsx'));
const MembershipPlans = lazy(() => import('./pages/owner/MembershipPlans.jsx'));
const Memberships = lazy(() => import('./pages/owner/Memberships.jsx'));
const Foods = lazy(() => import('./pages/owner/Foods.jsx'));
const AttendanceList = lazy(() => import('./pages/owner/AttendanceList.jsx'));

function RequireRole({ roles, children }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Loading label="Opening MyPrimeFit" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return children;
}

function PublicOnly({ children }) {
  const { user, ready } = useAuth();
  if (!ready) return null;
  if (user) return <Navigate to={homeFor(user.role)} replace />;
  return children;
}

export default function App() {
  return (
    <Suspense fallback={<div className="px-6"><Loading /></div>}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
        <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<Navigate to="/forgot-password" replace />} />

        <Route path="/app/start" element={<RequireRole roles={['member']}><Onboarding /></RequireRole>} />
        <Route path="/app" element={<RequireRole roles={['member']}><AppShell /></RequireRole>}>
          <Route index element={<MemberDashboard />} />
          <Route path="log" element={<LogMeal />} />
          <Route path="meals" element={<MealHistory />} />
          <Route path="diet" element={<DietPlan />} />
          <Route path="workout" element={<Workout />} />
          <Route path="progress" element={<Progress />} />
          <Route path="attendance" element={<Attendance />} />
          <Route path="chat" element={<Chat />} />
          <Route path="files" element={<Files />} />
          <Route path="profile" element={<Profile />} />
        </Route>

        <Route path="/staff" element={<RequireRole roles={['coach', 'owner']}><AppShell /></RequireRole>}>
          <Route index element={<CoachDashboard />} />
          <Route path="members" element={<Members />} />
          <Route path="members/:id" element={<MemberDetail />} />
          <Route path="approvals" element={<Approvals />} />
          <Route path="approvals/diet/:id" element={<DietEditor />} />
          <Route path="approvals/workout/:id" element={<WorkoutEditor />} />
          <Route path="risk" element={<Risk />} />
          <Route path="outreach" element={<Outreach />} />
          <Route path="check-in" element={<CheckInDesk />} />
        </Route>

        <Route path="/owner" element={<RequireRole roles={['owner']}><AppShell /></RequireRole>}>
          <Route index element={<OwnerDashboard />} />
          <Route path="users" element={<Users />} />
          <Route path="plans" element={<MembershipPlans />} />
          <Route path="memberships" element={<Memberships />} />
          <Route path="foods" element={<Foods />} />
          <Route path="attendance" element={<AttendanceList />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
