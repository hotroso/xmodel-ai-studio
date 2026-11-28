import React, { useState } from 'react';
import { authService, AuthUser } from '../services/authService';

interface LoginGateProps {
  onAuthenticated: (user: AuthUser) => void;
}

export const LoginGate: React.FC<LoginGateProps> = ({ onAuthenticated }) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const { user } = await authService.login(username.trim(), password);
      onAuthenticated(user);
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
      setPassword('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
      <div className="bg-gray-800 border border-gray-700 rounded-2xl shadow-2xl w-full max-w-md p-8">
        <div className="flex flex-col items-center mb-6">
          <div className="w-12 h-12 bg-teal-500 rounded-xl flex items-center justify-center font-black text-xl text-gray-900 shadow-lg shadow-teal-500/20 mb-3">
            XM
          </div>
          <h1 className="text-2xl font-bold text-white">
            XModel <span className="text-teal-400">AI Studio</span>
          </h1>
          <p className="text-xs text-gray-400 mt-1">Sign in to access your studio workspace</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
              className="w-full bg-gray-900 border border-gray-600 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-teal-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1.5">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError(null);
              }}
              autoComplete="current-password"
              placeholder="Enter admin password..."
              required
              autoFocus
              className={`w-full bg-gray-900 border ${error ? 'border-red-500' : 'border-gray-600'} rounded-xl px-4 py-3 text-white focus:outline-none focus:border-teal-500 transition-colors`}
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-900/30 border border-red-500/50 text-red-300 text-xs">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-teal-500 hover:bg-teal-600 disabled:opacity-50 text-gray-950 font-bold py-3 rounded-xl transition-colors shadow-lg shadow-teal-500/20"
          >
            {submitting ? 'Signing in...' : 'Access Studio'}
          </button>
        </form>
      </div>
    </div>
  );
};
