import { Routes, Route, Navigate } from 'react-router-dom';
import { getToken } from './lib/api';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import FormEditor from './pages/FormEditor';
import FormResults from './pages/FormResults';
import PublicForm from './pages/PublicForm';

function PrivateRoute({ children }: { children: JSX.Element }) {
  return getToken() ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route
        path="/dashboard"
        element={
          <PrivateRoute>
            <Dashboard />
          </PrivateRoute>
        }
      />
      <Route
        path="/form/:id"
        element={
          <PrivateRoute>
            <FormEditor />
          </PrivateRoute>
        }
      />
      <Route
        path="/form/:id/results"
        element={
          <PrivateRoute>
            <FormResults />
          </PrivateRoute>
        }
      />
      <Route path="/f/:slug" element={<PublicForm />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
