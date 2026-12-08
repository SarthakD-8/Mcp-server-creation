
import { BrowserRouter, Navigate, NavLink, Route, Routes } from "react-router-dom";
import {
  LayoutDashboard,
  Receipt,
  Wallet,
  ChartNoAxesCombined,
  PiggyBank,
  Settings,
  Sparkles,
} from "lucide-react";
import Dashboard from "./pages/Dashboard";
import Expenses from "./pages/Expenses";
import Income from "./pages/Income";
import Budgets from "./pages/Budgets";
import Reports from "./pages/Reports";
import SettingsPage from "./pages/Settings";
import SQLLab from "./pages/SQLLab";
import "./App.css";

const navigation = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/expenses", label: "Expenses", icon: Receipt },
  { to: "/income", label: "Income", icon: Wallet },
  { to: "/budgets", label: "Budgets", icon: PiggyBank },
  { to: "/reports", label: "Reports", icon: ChartNoAxesCombined },
];

function AppLayout() {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <NavLink to="/dashboard" className="brand">
          <span className="brand-mark">
            <Wallet size={20} />
          </span>
          <span>
            <strong>Moneta</strong>
            <small>Expense Intelligence</small>
          </span>
        </NavLink>

        <div className="sidebar-section-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          {navigation.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <NavLink to="/sql-lab" className="nav-link">
            <Sparkles size={18} />
            <span>Financial Assistant</span>
          </NavLink>
          <NavLink to="/settings" className="nav-link">
            <Settings size={18} />
            <span>Settings</span>
          </NavLink>
          <div className="sidebar-footer">
            <span className="avatar">M</span>
            <span>
              <strong>My Workspace</strong>
              <small>Personal account</small>
            </span>
          </div>
        </div>
      </aside>

      <main className="app-main">
        <header className="topbar">
          <div className="mobile-brand">
            <span className="brand-mark"><Wallet size={18} /></span>
            <strong>Moneta</strong>
          </div>
          <div className="topbar-status">
            <span className="status-dot" />
            Personal workspace
          </div>
        </header>

        <div className="page-container">
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/expenses" element={<Expenses />} />
            <Route path="/income" element={<Income />} />
            <Route path="/budgets" element={<Budgets />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/sql-lab" element={<SQLLab />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </div>
      </main>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {navigation.slice(0, 5).map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `mobile-nav-link ${isActive ? "active" : ""}`
            }
          >
            <Icon size={19} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  );
}
