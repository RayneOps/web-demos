import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { useAuthStore } from './store/authStore';
import { authApi } from './services/api';
import { ToastContainer } from './utils/toast';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthInitializer />
    <App />
    <ToastContainer />
  </React.StrictMode>
);

function AuthInitializer() {
  const { token, login, setLoading } = useAuthStore();

  React.useEffect(() => {
    const initAuth = async () => {
      const storedToken = localStorage.getItem('token');
      if (storedToken) {
        try {
          const result = await authApi.me();
          login(result.user, storedToken);
        } catch {
          localStorage.removeItem('token');
        }
      }
      setLoading(false);
    };
    initAuth();
  }, [login, setLoading]);

  return null;
}