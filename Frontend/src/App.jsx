
import { Routes, Route } from "react-router-dom";

import MainLayout from "./Components/MainLayout";
import Outh from "./Components/Outh";
import AdminRoute from "./Components/AdminRoute";
import PermissionRoute from "./Components/PermissionRoute";

import Home from "./Pages/Home";
import About from "./Pages/About";
import Contact from "./Pages/Contact";
import SignUp from "./Pages/SignUp";
import SignIn from "./Pages/SignIn";
import Profile from "./Components/Profile";
import Leardership from "./Pages/Leardership";
import Events from "./Pages/Events";
import Admin from "./Pages/Admin";
import AdminLogin from "./Pages/AdminLogin";
import LeaderEvents from "./Pages/LeaderEvents";
import Events1 from "./Components/Events1";
import { Devotional } from "./Components/Devotional";
import ProtectedRoute from "./Components/ProtectedRoute";
import Welcome from "./Pages/Identity";

import FinanceShell from "./Pages/Finance/FinanceShell";
import FinanceDashboard from "./Pages/Finance/FinanceDashboard";
import FinanceTransactions from "./Pages/Finance/FinanceTransactions";
import FinanceCategories from "./Pages/Finance/FinanceCategories";
import FinanceAudit from "./Pages/Finance/FinanceAudit";
import FinanceReports from "./Pages/Finance/FinanceReports";
import FinanceRequisitions from "./Pages/Finance/FinanceRequisitions";
import TreasurerManager from "./Pages/Finance/TreasurerManager";
import FinanceGiving from "./Pages/Finance/FinanceGiving";

import LeadershipDashboard from "./Pages/LeadershipDashboard";
import { Givining } from "./Pages/Givining";

function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/about" element={<About />} />
        <Route path="/learders" element={<Leardership />} />
        <Route path="/events" element={<Events1 />} />
        <Route path="/devotion" element={<Devotional />} />
        <Route path="/identiy" element={<Welcome />} />
        <Route path="/give" element={<Givining />} />
      </Route>

      <Route element={<Outh />}>
        <Route path="/signup" element={<SignUp />} />
        <Route path="/signin" element={<SignIn />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/profile" element={<Profile />} />
          <Route
            path="/leader"
            element={
              <ProtectedRoute>
                <LeadershipDashboard />
              </ProtectedRoute>
            }
          />
        </Route>
      </Route>

      <Route
        path="/leader/events"
        element={
          <PermissionRoute permission="events.manage">
            <LeaderEvents />
          </PermissionRoute>
        }
      />

      <Route path="/admin/login" element={<AdminLogin />} />

      <Route
        path="/admin"
        element={
          <AdminRoute>
            <Admin />
          </AdminRoute>
        }
      />

      <Route path="/finance" element={<FinanceShell />}>
        <Route index element={<FinanceDashboard />} />
        <Route path="transactions" element={<FinanceTransactions />} />
        <Route path="reports" element={<FinanceReports />} />
        <Route path="requisitions" element={<FinanceRequisitions />} />
        <Route path="categories" element={<FinanceCategories />} />
        <Route path="giving" element={<FinanceGiving />} />
        <Route path="audit" element={<FinanceAudit />} />
        <Route path="treasurer" element={<TreasurerManager />} />
      </Route>
    </Routes>
  );
}

export default App;
