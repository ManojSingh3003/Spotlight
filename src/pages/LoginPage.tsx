import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Navigate } from 'react-router-dom';

export const LoginPage = () => {
  const { user, login } = useAuth();

  if (user) return <Navigate to="/" replace />;

  return (
    <div className="flex flex-col h-screen items-center justify-center bg-surface p-4 text-center">
      <h1 className="text-4xl font-bold text-text-main mb-2">Spotlight</h1>
      <p className="text-text-sec mb-8 max-w-sm">Report infrastructure issues in 15 seconds. AI handles the rest.</p>
      
      <button 
        onClick={login}
        className="bg-primary text-white font-semibold py-3 px-6 rounded-lg shadow-md hover:bg-blue-700 active:scale-95 transition-all w-full max-w-xs"
      >
        Continue with Google
      </button>
    </div>
  );
};
