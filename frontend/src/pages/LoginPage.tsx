/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/set-state-in-effect */
import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { cryptoService } from '../services/cryptoService';
import { apiService } from '../services/apiService';

const LoginPage: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (location.state?.message) {
      setSuccessMessage(location.state.message);
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');
    setLoading(true);

    try {
      const masterSalt = await apiService.getSalt(username);
      const masterKey = await cryptoService.deriveMasterKey(password, masterSalt);
      const authHash = await cryptoService.generateAuthHash(masterKey);

      await apiService.login(username, authHash);

      navigate('/dashboard', { state: { masterKey: Array.from(masterKey) } });

    } catch (err: any) {
      console.error(err);
      setError(err.response?.data?.message || 'Невірний логін або пароль');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mt-5">
      <div className="row justify-content-center">
        <div className="col-md-6 col-lg-4">
          <div className="card shadow-sm">
            <div className="card-body p-4">
              <h2 className="text-center mb-4">Вхід у систему</h2>
              
              {successMessage && <div className="alert alert-success">{successMessage}</div>}
              {error && <div className="alert alert-danger">{error}</div>}
              
              <form onSubmit={handleLogin}>
                <div className="mb-3">
                  <label className="form-label">Логін</label>
                  <input
                    type="text"
                    className="form-control"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    placeholder="Введіть логін"
                  />
                </div>

                <div className="mb-4">
                  <label className="form-label">Майстер-пароль</label>
                  <input
                    type="password"
                    className="form-control"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="Введіть ваш майстер-пароль"
                  />
                </div>

                <button 
                  type="submit" 
                  className="btn btn-primary w-100 mb-3" 
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                      Дешифрування ключів...
                    </>
                  ) : 'Увійти'}
                </button>
                
                <div className="text-center">
                  <Link to="/register" className="text-decoration-none">Немає акаунту? Зареєструватися</Link>
                </div>
              </form>
            </div>
          </div>
          
          <div className="mt-4 p-3 bg-light border rounded">
            <small className="text-muted d-block text-center">
              <strong>Zero-Knowledge:</strong> Ваш пароль ніколи не передається по мережі. Сервер перевіряє лише криптографічний доказ (Auth Hash).
            </small>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;