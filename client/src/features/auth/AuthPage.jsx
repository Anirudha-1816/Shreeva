import React from 'react';
import { useAuth } from './features/auth/AuthContext';
import Login from './features/auth/pages/Login';
import Signup from './features/auth/pages/Signup';

export default function AuthPage() {
  const [isLogin, setIsLogin] = React.useState(true);

  return isLogin ? (
    <Login onSwitchToSignup={() => setIsLogin(false)} />
  ) : (
    <Signup onSwitchToLogin={() => setIsLogin(true)} />
  );
}
