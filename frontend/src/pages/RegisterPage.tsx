import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { cryptoService } from "../services/cryptoService";
import { apiService } from "../services/apiService";
import axios from "axios";

const RegisterPage: React.FC = () => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Паролі не збігаються");
      return;
    }

    if (password.length < 8) {
      setError("Пароль має бути не менше 8 символів");
      return;
    }

    setLoading(true);

    try {
      const masterSalt = cryptoService.generateSalt();
      const masterKey = await cryptoService.deriveMasterKey(
        password,
        masterSalt,
      );
      const authHash = await cryptoService.generateAuthHash(masterKey);
      const vaultKey = await cryptoService.generateVaultKey();

      const { encryptedKeyBase64, ivBase64 } =
        await cryptoService.encryptVaultKey(vaultKey, masterKey);

      await apiService.register({
        username,
        masterSalt,
        authHash,
        encryptedVaultKey: encryptedKeyBase64,
        vaultKeyIv: ivBase64,
      });

      navigate("/login", {
        state: { message: "Реєстрація успішна! Увійдіть у систему." },
      });
    } catch (err: unknown) {
      console.error(err);
      if (axios.isAxiosError(err)) {
        setError(
          err.response?.data?.message || "Помилка сервера під час реєстрації",
        );
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Сталася невідома помилка під час реєстрації");
      }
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
              <h2 className="text-center mb-4">Створити акаунт</h2>

              {error && <div className="alert alert-danger">{error}</div>}

              <form onSubmit={handleRegister}>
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

                <div className="mb-3">
                  <label className="form-label">Майстер-пароль</label>
                  <input
                    type="password"
                    className="form-control"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="Мінімум 8 символів"
                  />
                  <div className="form-text">
                    Цей пароль ніколи не передається на сервер. Не забудьте
                    його!
                  </div>
                </div>

                <div className="mb-4">
                  <label className="form-label">Підтвердження пароля</label>
                  <input
                    type="password"
                    className="form-control"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-primary w-100 mb-3"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span
                        className="spinner-border spinner-border-sm me-2"
                        role="status"
                        aria-hidden="true"
                      ></span>
                      Обчислення ключів...
                    </>
                  ) : (
                    "Зареєструватися"
                  )}
                </button>

                <div className="text-center">
                  <Link to="/login" className="text-decoration-none">
                    Вже є акаунт? Увійти
                  </Link>
                </div>
              </form>
            </div>
          </div>

          <div className="mt-4 p-3 bg-light border rounded">
            <small className="text-muted d-block text-center">
              <strong>Технічна примітка:</strong> Під час натискання кнопки
              браузер виконує алгоритм Argon2id (64MB RAM, 3 ітерації) для
              генерації ключів локально.
            </small>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;
