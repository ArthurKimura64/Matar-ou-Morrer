import { useCallback, useEffect, useState } from 'react';
import authService from '../../services/authService';
import BaseModal from '../../components/BaseModal';
import { validatePlayerName } from '../../utils/validation';

const AuthModal = ({ show, onClose, onAuthSuccess, initialMode, localization }) => {
  const [mode, setMode] = useState(initialMode || 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [registrationOpen, setRegistrationOpen] = useState(true);

  const resetForm = useCallback(() => {
    setEmail('');
    setPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setDisplayName('');
    setError('');
    setSuccess('');
  }, []);

  useEffect(() => {
    if (!show) return undefined;
    let active = true;
    setMode(initialMode || 'login');
    resetForm();
    authService
      .isRegistrationOpen()
      .then((open) => {
        if (active) setRegistrationOpen(open);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [show, initialMode, resetForm]);

  const handleEmailAuth = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      if (mode === 'register') {
        const nameCheck = validatePlayerName(displayName, 50);
        if (!nameCheck.valid) {
          setError(nameCheck.error);
          setLoading(false);
          return;
        }
        if (password.length < 6) {
          setError(localization?.['UI.Auth.PasswordMinLength'] || 'A senha deve ter pelo menos 6 caracteres');
          setLoading(false);
          return;
        }
        const data = await authService.signUpWithEmail(email, password, nameCheck.sanitized);
        if (data.session && data.user) {
          onAuthSuccess(data.user);
          onClose();
        } else if (data.user) {
          setSuccess('Conta criada! Confirme o link enviado ao seu email para fazer login.');
          setLoading(false);
          return;
        }
      } else if (mode === 'forgot') {
        await authService.resetPasswordForEmail(email);
        setSuccess(
          localization?.['UI.Auth.RecoveryEmailSent'] ||
            'Email de recuperação enviado! Verifique sua caixa de entrada.'
        );
        setLoading(false);
        return;
      } else if (mode === 'changePassword') {
        if (newPassword.length < 6) {
          setError(
            localization?.['UI.Auth.NewPasswordMinLength'] || 'A nova senha deve ter pelo menos 6 caracteres'
          );
          setLoading(false);
          return;
        }
        if (newPassword !== confirmPassword) {
          setError(localization?.['UI.Auth.PasswordMismatch'] || 'As senhas não coincidem');
          setLoading(false);
          return;
        }
        await authService.updatePassword(newPassword);
        setSuccess(localization?.['UI.Auth.PasswordChanged'] || 'Senha alterada com sucesso!');
        setLoading(false);
        return;
      } else {
        const data = await authService.signInWithEmail(email, password);
        if (data.user) {
          const banStatus = await authService.checkBanStatus(data.user.id);
          if (banStatus === null) {
            await authService.signOut();
            setError('Não foi possível verificar o status da conta. Tente novamente.');
            setLoading(false);
            return;
          }
          if (banStatus.banned) {
            await authService.signOut();
            setError(
              banStatus.reason ? `Sua conta foi banida: ${banStatus.reason}` : 'Sua conta foi banida.'
            );
            setLoading(false);
            return;
          }
          onAuthSuccess(data.user);
          onClose();
        }
      }
    } catch (err) {
      const messages = {
        'Invalid login credentials': localization?.['UI.Auth.InvalidCredentials'] || 'Email ou senha incorretos',
        'User already registered': localization?.['UI.Auth.AlreadyRegistered'] || 'Este email já está registrado',
        'For security purposes, you can only request this after 60 seconds.':
          localization?.['UI.Auth.RateLimited'] || 'Aguarde 60 segundos antes de solicitar novamente.',
        'New password should be different from the old password.':
          localization?.['UI.Auth.SamePassword'] || 'A nova senha deve ser diferente da senha atual.'
      };
      setError(messages[err.message] || err.message);
    }
    setLoading(false);
  };

  const switchMode = (newMode) => {
    setMode(newMode);
    resetForm();
  };

  if (!show) return null;

  const titles = {
    login: localization?.['UI.Auth.Title.Login'] || '🔑 Entrar',
    register: localization?.['UI.Auth.Title.Register'] || '📝 Criar Conta',
    forgot: localization?.['UI.Auth.Title.Forgot'] || '🔒 Recuperar Senha',
    changePassword: localization?.['UI.Auth.Title.ChangePassword'] || '🔐 Mudar Senha'
  };

  return (
    <BaseModal show={show} onClose={onClose} title={titles[mode]} borderVariant="secondary" maxWidth="460px">
      {error && (
        <div
          className="rounded-kod-btn border border-kod-danger/60 bg-kod-danger/15 px-3 py-2 text-sm text-kod-main mb-4"
          role="alert"
        >
          {error}
        </div>
      )}
      {success && (
        <div
          className="rounded-kod-btn border border-kod-success/60 bg-kod-success/15 px-3 py-2 text-sm text-kod-main mb-4"
          role="alert"
        >
          {success}
        </div>
      )}

      <form onSubmit={handleEmailAuth} className="space-y-4">
        {mode === 'register' && (
          <div>
            <label htmlFor="auth-display-name" className="block text-sm font-medium text-kod-main mb-1">
              {localization?.['UI.Auth.DisplayNameLabel'] || 'Nome de Exibição'}
            </label>
            <input
              id="auth-display-name"
              type="text"
              autoComplete="name"
              className="kod-input"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={localization?.['UI.Auth.DisplayNamePlaceholder'] || 'Como outros jogadores vão te ver'}
              maxLength={50}
              required
            />
          </div>
        )}

        {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
          <div>
            <label htmlFor="auth-email" className="block text-sm font-medium text-kod-main mb-1">
              {localization?.['UI.Auth.EmailLabel'] || 'Email'}
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              className="kod-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={localization?.['UI.Auth.EmailPlaceholder'] || 'seu@email.com'}
              required
            />
          </div>
        )}

        {(mode === 'login' || mode === 'register') && (
          <div>
            <label htmlFor="auth-password" className="block text-sm font-medium text-kod-main mb-1">
              {localization?.['UI.Auth.PasswordLabel'] || 'Senha'}
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              className="kod-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                mode === 'register'
                  ? localization?.['UI.Auth.PasswordPlaceholderNew'] || 'Mínimo 6 caracteres'
                  : localization?.['UI.Auth.PasswordPlaceholder'] || 'Sua senha'
              }
              minLength={6}
              required
            />
          </div>
        )}

        {mode === 'changePassword' && (
          <>
            <div>
              <label htmlFor="auth-new-password" className="block text-sm font-medium text-kod-main mb-1">
                {localization?.['UI.Auth.NewPasswordLabel'] || 'Nova Senha'}
              </label>
              <input
                id="auth-new-password"
                type="password"
                autoComplete="new-password"
                className="kod-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={localization?.['UI.Auth.PasswordPlaceholderNew'] || 'Mínimo 6 caracteres'}
                minLength={6}
                required
              />
            </div>
            <div>
              <label htmlFor="auth-confirm-password" className="block text-sm font-medium text-kod-main mb-1">
                {localization?.['UI.Auth.ConfirmPasswordLabel'] || 'Confirmar Nova Senha'}
              </label>
              <input
                id="auth-confirm-password"
                type="password"
                autoComplete="new-password"
                className="kod-input"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={localization?.['UI.Auth.ConfirmPasswordPlaceholder'] || 'Repita a nova senha'}
                minLength={6}
                required
              />
            </div>
          </>
        )}

        <button type="submit" className="kod-btn kod-btn-primary w-full py-2.5" disabled={loading}>
          {loading ? (
            <>
              <span className="kod-spinner w-4 h-4" aria-hidden="true" />
              <span>{localization?.['UI.Auth.Processing'] || 'Processando...'}</span>
            </>
          ) : mode === 'login' ? (
            localization?.['UI.Auth.Submit.Login'] || 'Entrar'
          ) : mode === 'register' ? (
            localization?.['UI.Auth.Submit.Register'] || 'Criar Conta'
          ) : mode === 'forgot' ? (
            localization?.['UI.Auth.Submit.Forgot'] || 'Enviar Email de Recuperação'
          ) : (
            localization?.['UI.Auth.Submit.ChangePassword'] || 'Alterar Senha'
          )}
        </button>
      </form>

      <footer className="text-center mt-4 space-y-1.5 text-xs text-kod-muted">
        {mode === 'login' && (
          <>
            <div>
              <button
                type="button"
                className="bg-transparent border-0 p-0 font-semibold text-kod-warning hover:underline"
                onClick={() => switchMode('forgot')}
              >
                {localization?.['UI.Auth.ForgotPassword'] || 'Esqueceu a senha?'}
              </button>
            </div>
            {registrationOpen ? (
              <div>
                {localization?.['UI.Auth.NoAccount'] || 'Não tem conta?'}{' '}
                <button
                  type="button"
                  className="bg-transparent border-0 p-0 font-semibold text-kod-primary hover:underline"
                  onClick={() => switchMode('register')}
                >
                  {localization?.['UI.Auth.CreateAccount'] || 'Criar conta'}
                </button>
              </div>
            ) : (
              <p className="text-kod-danger font-medium m-0">
                {localization?.['UI.Auth.RegistrationClosed'] || '🚫 Novos cadastros estão desativados.'}
              </p>
            )}
          </>
        )}

        {mode === 'register' && (
          <div>
            {localization?.['UI.Auth.HasAccount'] || 'Já tem conta?'}{' '}
            <button
              type="button"
              className="bg-transparent border-0 p-0 font-semibold text-kod-primary hover:underline"
              onClick={() => switchMode('login')}
            >
              {localization?.['UI.Auth.GoToLogin'] || 'Entrar'}
            </button>
          </div>
        )}

        {mode === 'forgot' && (
          <div>
            {localization?.['UI.Auth.RememberedPassword'] || 'Lembrou a senha?'}{' '}
            <button
              type="button"
              className="bg-transparent border-0 p-0 font-semibold text-kod-primary hover:underline"
              onClick={() => switchMode('login')}
            >
              {localization?.['UI.Auth.BackToLogin'] || 'Voltar ao login'}
            </button>
          </div>
        )}

        {mode === 'changePassword' && (
          <div>
            <button
              type="button"
              className="bg-transparent border-0 p-0 font-semibold text-kod-primary hover:underline"
              onClick={onClose}
            >
              {localization?.['UI.Common.Cancel'] || 'Cancelar'}
            </button>
          </div>
        )}
      </footer>
    </BaseModal>
  );
};

export default AuthModal;