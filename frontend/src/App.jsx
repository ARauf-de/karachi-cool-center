import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import PublicLayout from "./components/layout/PublicLayout";
import AdminLayout from "./components/layout/AdminLayout";
import { RequireAuth, GuestOnly } from "./components/layout/Guards";
import { Skeleton } from "./components/ui/States";

// Route-level code splitting. The 3D bundle only loads with the Home page.
const Home = lazy(() => import("./pages/public/Home"));
const About = lazy(() => import("./pages/public/About"));
const ServicesPage = lazy(() => import("./pages/public/ServicesPage"));
const Contact = lazy(() => import("./pages/public/Contact"));
const RequestService = lazy(() => import("./pages/public/RequestService"));
const NotFound = lazy(() => import("./pages/public/NotFound"));
const Login = lazy(() => import("./pages/auth/Login"));
const Register = lazy(() => import("./pages/auth/Register"));
const VerifyOtp = lazy(() => import("./pages/auth/VerifyOtp"));
const Dashboard = lazy(() => import("./pages/admin/Dashboard"));
const Customers = lazy(() => import("./pages/admin/Customers"));
const CustomerDetail = lazy(() => import("./pages/admin/CustomerDetail"));
const Products = lazy(() => import("./pages/admin/Products"));
const Warranties = lazy(() => import("./pages/admin/Warranties"));
const UsedItems = lazy(() => import("./pages/public/UsedItems"));
const ServicesAdmin = lazy(() => import("./pages/admin/ServicesAdmin"));
const Repairs = lazy(() => import("./pages/admin/Repairs"));
const RepairDetail = lazy(() => import("./pages/admin/RepairDetail"));
const RepairBill = lazy(() => import("./pages/admin/RepairBill"));
const Requests = lazy(() => import("./pages/admin/Requests"));
const Team = lazy(() => import("./pages/admin/Team"));
const SettingsPage = lazy(() => import("./pages/admin/SettingsPage"));
const System = lazy(() => import("./pages/admin/System"));
const Followups = lazy(() => import("./pages/admin/Followups"));
const Parts = lazy(() => import("./pages/admin/Parts"));
const Activity = lazy(() => import("./pages/admin/Activity"));
const Reports = lazy(() => import("./pages/admin/Reports"));
const Expenses = lazy(() => import("./pages/admin/Expenses"));
const TrackRepair = lazy(() => import("./pages/public/TrackRepair"));

const PageFallback = () => (
  <div className="container-x space-y-4 py-24" role="status" aria-label="Loading page">
    <Skeleton className="h-10 w-1/3" /><Skeleton className="h-48" /><Skeleton className="h-48" />
  </div>
);

const Page = ({ children }) => (
  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.28 }}>
    {children}
  </motion.div>
);

export default function App() {
  const location = useLocation();
  const key = location.pathname.startsWith("/dashboard") ? "dash" : location.pathname;
  return (
    <Suspense fallback={<PageFallback />}>
      <AnimatePresence mode="wait" initial={false}>
        <Routes location={location} key={key}>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Page><Home /></Page>} />
            <Route path="/about" element={<Page><About /></Page>} />
            <Route path="/services" element={<Page><ServicesPage /></Page>} />
            <Route path="/contact" element={<Page><Contact /></Page>} />
            <Route path="/used-items" element={<Page><UsedItems /></Page>} />
            <Route path="/track" element={<Page><TrackRepair /></Page>} />
            <Route path="/request-service" element={<Page><RequestService /></Page>} />
            <Route path="/login" element={<GuestOnly><Page><Login /></Page></GuestOnly>} />
            <Route path="/register" element={<GuestOnly><Page><Register /></Page></GuestOnly>} />
            <Route path="/verify-otp" element={<Page><VerifyOtp /></Page>} />
            <Route path="*" element={<Page><NotFound /></Page>} />
          </Route>

          <Route path="/dashboard" element={<RequireAuth><AdminLayout /></RequireAuth>}>
            <Route index element={<Dashboard />} />
            <Route path="customers" element={<Customers />} />
            <Route path="customers/:id" element={<CustomerDetail />} />
            <Route path="appliances" element={<Navigate to="/dashboard/customers" replace />} />
            <Route path="products" element={<Products />} />
            <Route path="warranties" element={<Warranties />} />
            <Route path="followups" element={<Followups />} />
            <Route path="parts" element={<Parts />} />
            <Route path="services" element={<RequireAuth admin><ServicesAdmin /></RequireAuth>} />
            <Route path="repairs" element={<Repairs />} />
            <Route path="repairs/:id" element={<RepairDetail />} />
            <Route path="repairs/:id/bill" element={<RepairBill />} />
            <Route path="requests" element={<Requests />} />
            <Route path="team" element={<RequireAuth admin><Team /></RequireAuth>} />
            <Route path="settings" element={<RequireAuth admin><SettingsPage /></RequireAuth>} />
            <Route path="reports" element={<RequireAuth admin><Reports /></RequireAuth>} />
            <Route path="activity" element={<RequireAuth admin><Activity /></RequireAuth>} />
            <Route path="expenses" element={<RequireAuth admin><Expenses /></RequireAuth>} />
            <Route path="system" element={<RequireAuth admin><System /></RequireAuth>} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Routes>
      </AnimatePresence>
    </Suspense>
  );
}
