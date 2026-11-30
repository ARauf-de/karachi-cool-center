import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { LayoutDashboard, Users, ShieldCheck, Package, Wrench, ClipboardList, Inbox, Settings, Rocket, BarChart3, Receipt, CalendarClock, Boxes, History, UserCog, LogOut, Menu, X, Globe } from "lucide-react";
import Logo from "../ui/Logo";
import NotificationBell from "../admin/NotificationBell";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { initials } from "../../lib/format";
import { assetUrl } from "../../lib/http";

const NAV = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/dashboard/repairs", label: "Repairs", icon: ClipboardList },
  { to: "/dashboard/requests", label: "Requests", icon: Inbox },
  { to: "/dashboard/customers", label: "Customers", icon: Users },
  { to: "/dashboard/warranties", label: "Warranties", icon: ShieldCheck },
  { to: "/dashboard/parts", label: "Spare parts", icon: Boxes },
  { to: "/dashboard/followups", label: "Follow-ups", icon: CalendarClock },
  { to: "/dashboard/products", label: "Products", icon: Package },
  { to: "/dashboard/reports", label: "Reports", icon: BarChart3, admin: true },
  { to: "/dashboard/activity", label: "Activity log", icon: History, admin: true },
  { to: "/dashboard/expenses", label: "Expenses", icon: Receipt, admin: true },
  { to: "/dashboard/services", label: "Services", icon: Wrench, admin: true },
  { to: "/dashboard/team", label: "Team", icon: UserCog, admin: true },
  { to: "/dashboard/settings", label: "Shop settings", icon: Settings, admin: true },
  { to: "/dashboard/system", label: "New system / backup", icon: Rocket, admin: true }
];

function SidebarContent({ onNavigate }) {
  const { user, isAdmin, logout } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const out = async () => { await logout(); toast.info("Signed out"); nav("/login"); };
  return (
    <div className="flex h-full flex-col bg-ink-950 text-white">
      <div className="flex h-16 items-center border-b border-white/10 px-5"><Link to="/dashboard" onClick={onNavigate}><Logo /></Link></div>
      <nav className="scroll-thin flex-1 space-y-1 overflow-y-auto p-3" aria-label="Dashboard">
        {NAV.filter((n) => !n.admin || isAdmin).map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} onClick={onNavigate}
            className={({ isActive }) => `group relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${isActive ? "text-white" : "text-white/55 hover:bg-white/5 hover:text-white"}`}>
            {({ isActive }) => (<>
              {isActive && <motion.span layoutId="navpill" className="absolute inset-0 rounded-xl bg-gradient-to-r from-frost-500/30 to-frost-500/5 ring-1 ring-frost-400/30" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
              <Icon className={`relative h-[18px] w-[18px] ${isActive ? "text-frost-300" : ""}`} /><span className="relative">{label}</span>
            </>)}
          </NavLink>
        ))}
        <Link to="/" onClick={onNavigate} className="mt-4 flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm text-white/45 transition hover:bg-white/5 hover:text-white"><Globe className="h-[18px] w-[18px]" />View website</Link>
      </nav>
      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
          {user?.profilePicture ? <img src={assetUrl(user.profilePicture)} alt="" className="h-10 w-10 rounded-full object-cover" /> :
            <div className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-frost-400 to-frost-600 text-sm font-bold">{initials(user?.fullname)}</div>}
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{user?.fullname}</p><p className="text-xs capitalize text-white/45">{user?.role}</p></div>
          <button onClick={out} aria-label="Sign out" className="rounded-lg p-2 text-white/50 transition hover:bg-white/10 hover:text-white"><LogOut className="h-4 w-4" /></button>
        </div>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [loc.pathname]);
  const title = NAV.find((n) => (n.end ? loc.pathname === n.to : loc.pathname.startsWith(n.to)))?.label || "Dashboard";

  return (
    <div className="min-h-dvh bg-slate-100/70">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block"><SidebarContent /></aside>
      <AnimatePresence>
        {open && (<>
          <motion.div className="fixed inset-0 z-40 bg-ink-950/60 backdrop-blur-sm lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.aside className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] lg:hidden" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ type: "spring", stiffness: 380, damping: 36 }}>
            <button onClick={() => setOpen(false)} aria-label="Close menu" className="absolute right-3 top-4 z-10 rounded-lg p-1.5 text-white/60"><X className="h-5 w-5" /></button>
            <SidebarContent onNavigate={() => setOpen(false)} />
          </motion.aside>
        </>)}
      </AnimatePresence>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200/80 bg-white/80 px-4 backdrop-blur-xl sm:px-8">
          <button onClick={() => setOpen(true)} aria-label="Open menu" className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-600 lg:hidden"><Menu className="h-5 w-5" /></button>
          <h1 className="font-display text-lg font-bold text-ink-900">{title}</h1>
          <NotificationBell />
        </header>
        <main className="px-4 py-6 sm:px-8 sm:py-8"><motion.div key={loc.pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}><Outlet /></motion.div></main>
      </div>
    </div>
  );
}
