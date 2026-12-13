import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Landing from './pages/Landing';
import Login from './pages/Login';
import DashboardLayout from './layouts/DashboardLayout';
import Overview from './pages/Overview';
import Vendors from './pages/Vendors';
import VendorDetail from './pages/VendorDetail';
import Units from './pages/Units';
import OperationInput from './pages/OperationInput';
import QhseInput from './pages/QhseInput';
import Commissioning from './pages/Commissioning';
import Spip from './pages/Spip';
import Evaluations from './pages/Evaluations';
import EvaluationForm from './pages/EvaluationForm';
import Settings from './pages/Settings';
import ChangePassword from './pages/ChangePassword';
import SuperUserRoute from './components/SuperUserRoute';
import Companies from './pages/admin/Companies';
import Applications from './pages/admin/Applications';
import Privileges from './pages/admin/Privileges';
import Users from './pages/admin/Users';
import UserDetail from './pages/admin/UserDetail';

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<DashboardLayout />}>
                <Route index element={<Navigate to="overview" replace />} />
                <Route path="overview" element={<Overview />} />
                <Route path="vendors" element={<Vendors />} />
                <Route path="vendors/:id" element={<VendorDetail />} />
                <Route path="units" element={<Units />} />
                <Route path="operation" element={<OperationInput />} />
                <Route path="qhse" element={<QhseInput />} />
                <Route path="commissioning" element={<Commissioning />} />
                <Route path="spip" element={<Spip />} />
                <Route path="evaluations" element={<Evaluations />} />
                <Route path="evaluations/new" element={<EvaluationForm />} />
                <Route path="evaluations/:id" element={<EvaluationForm />} />
                <Route path="settings" element={<Settings />} />
                <Route path="settings/change-password" element={<ChangePassword />} />
                <Route path="admin" element={<SuperUserRoute />}>
                  <Route index element={<Navigate to="companies" replace />} />
                  <Route path="companies" element={<Companies />} />
                  <Route path="applications" element={<Applications />} />
                  <Route path="privileges" element={<Privileges />} />
                  <Route path="users" element={<Users />} />
                  <Route path="users/:userId" element={<UserDetail />} />
                </Route>
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
