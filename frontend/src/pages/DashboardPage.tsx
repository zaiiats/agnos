import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { cryptoService } from '../services/cryptoService';
import { apiService } from '../services/apiService';

interface PasswordEntry {
  id: string;
  website: string;
  login: string;
  pass: string;
}

const DashboardPage: React.FC = () => {
  const [passwords, setPasswords] = useState<PasswordEntry[]>([]);
  const [vaultKey, setVaultKey] = useState<CryptoKey | null>(null);
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [newSite, setNewSite] = useState('');
  const [newLogin, setNewLogin] = useState('');
  const [newPass, setNewPass] = useState('');

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const initVault = async () => {
      try {
        const masterKeyArray = location.state?.masterKey;
        if (!masterKeyArray) {
          navigate('/login', { state: { message: 'Сесію завершено для вашої безпеки. Увійдіть знову.' } });
          return;
        }

        const masterKey = new Uint8Array(masterKeyArray);

        const vaultData = await apiService.getVault();

        if (!vaultData || !vaultData.encryptedVaultKey) {
          throw new Error('Сховище пошкоджено або не знайдено');
        }

        const decryptedVaultKey = await cryptoService.decryptVaultKey(
          vaultData.encryptedVaultKey,
          vaultData.vaultKeyIv,
          masterKey
        );
        setVaultKey(decryptedVaultKey);

        if (vaultData.encryptedData && vaultData.dataIv) {
          const decryptedJson = await cryptoService.decryptData(
            vaultData.encryptedData,
            vaultData.dataIv,
            decryptedVaultKey
          );
          setPasswords(JSON.parse(decryptedJson));
        }

        setLoading(false);
      } catch (err) {
        console.error('Помилка дешифрування сховища:', err);
        setError('Не вдалося розшифрувати дані. Можливо, пошкоджений ключ.');
        setLoading(false);
      }
    };

    initVault();
  }, [location, navigate]);

  const saveVault = async (updatedPasswords: PasswordEntry[]) => {
    if (!vaultKey) return;
    setSaving(true);
    try {
      const jsonString = JSON.stringify(updatedPasswords);
      const { cipherTextBase64, ivBase64 } = await cryptoService.encryptData(jsonString, vaultKey);

      await apiService.updateVault({
        encryptedData: cipherTextBase64,
        dataIv: ivBase64
      });

      setPasswords(updatedPasswords);
      
      setNewSite('');
      setNewLogin('');
      setNewPass('');
    } catch (err) {
      console.error('Помилка збереження:', err);
      setError('Не вдалося зберегти дані на сервер');
    } finally {
      setSaving(false);
    }
  };

  const handleAddPassword = (e: React.FormEvent) => {
    e.preventDefault();
    const newEntry: PasswordEntry = {
      id: crypto.randomUUID(),
      website: newSite,
      login: newLogin,
      pass: newPass
    };
    
    const updatedPasswords = [...passwords, newEntry];
    saveVault(updatedPasswords);
  };

  const handleDelete = (id: string) => {
    const updatedPasswords = passwords.filter(p => p.id !== id);
    saveVault(updatedPasswords);
  };

  const handleLogout = async () => {
    await apiService.logout();
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center vh-100">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Завантаження та дешифрування...</span>
        </div>
        <span className="ms-3">Завантаження та дешифрування сховища...</span>
      </div>
    );
  }

  return (
    <div>
      <nav className="navbar navbar-dark bg-dark mb-4 shadow-sm">
        <div className="container">
          <span className="navbar-brand mb-0 h1">Agnos Vault</span>
          <button className="btn btn-outline-light btn-sm" onClick={handleLogout}>
            Вийти
          </button>
        </div>
      </nav>

      <div className="container">
        {error && <div className="alert alert-danger">{error}</div>}

        <div className="row">
          <div className="col-md-4 mb-4">
            <div className="card shadow-sm">
              <div className="card-header bg-white">
                <h5 className="mb-0">Додати запис</h5>
              </div>
              <div className="card-body">
                <form onSubmit={handleAddPassword}>
                  <div className="mb-3">
                    <label className="form-label text-muted small">Сайт / Сервіс</label>
                    <input type="text" className="form-control" value={newSite} onChange={e => setNewSite(e.target.value)} required placeholder="Наприклад: GitHub" />
                  </div>
                  <div className="mb-3">
                    <label className="form-label text-muted small">Логін / Email</label>
                    <input type="text" className="form-control" value={newLogin} onChange={e => setNewLogin(e.target.value)} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label text-muted small">Пароль</label>
                    <input type="password" className="form-control" value={newPass} onChange={e => setNewPass(e.target.value)} required />
                  </div>
                  <button type="submit" className="btn btn-primary w-100" disabled={saving}>
                    {saving ? 'Шифрування...' : 'Зберегти в сховище'}
                  </button>
                </form>
              </div>
            </div>
          </div>

          <div className="col-md-8">
            <div className="card shadow-sm">
              <div className="card-header bg-white d-flex justify-content-between align-items-center">
                <h5 className="mb-0">Мої паролі</h5>
                <span className="badge bg-secondary">{passwords.length} записів</span>
              </div>
              <div className="card-body p-0">
                {passwords.length === 0 ? (
                  <div className="p-4 text-center text-muted">
                    Сховище порожнє. Додайте свій перший пароль.
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-hover mb-0 align-middle">
                      <thead className="table-light">
                        <tr>
                          <th>Сайт</th>
                          <th>Логін</th>
                          <th>Пароль</th>
                          <th className="text-end">Дії</th>
                        </tr>
                      </thead>
                      <tbody>
                        {passwords.map((p) => (
                          <tr key={p.id}>
                            <td className="fw-bold">{p.website}</td>
                            <td>{p.login}</td>
                            <td>
                              <div className="input-group input-group-sm" style={{ maxWidth: '150px' }}>
                                <input type="password" value={p.pass} className="form-control border-0 bg-transparent" readOnly />
                                <button className="btn btn-outline-secondary border-0" type="button" onClick={() => navigator.clipboard.writeText(p.pass)} title="Копіювати">
                                  <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="currentColor" className="bi bi-copy" viewBox="0 0 16 16">
                                    <path fillRule="evenodd" d="M4 2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm2-1a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V2a1 1 0 0 0-1-1zM2 5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-1h1v1a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h1v1z"/>
                                  </svg>
                                </button>
                              </div>
                            </td>
                            <td className="text-end">
                              <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(p.id)}>
                                Видалити
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;