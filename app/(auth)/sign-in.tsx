import { useRouter } from 'expo-router';
import { useState } from 'react';

import { t } from '@/i18n';
import { AuthScreen, Button, ErrorText, Field } from '@/features/auth/AuthForm';
import { authErrorMessage } from '@/features/auth/errorMessage';
import { useAuthStore } from '@/features/auth/store';
import { isValidEmail, isValidPassword } from '@/features/auth/validation';

export default function SignIn() {
  const router = useRouter();
  const { signIn, busy, error } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const emailErr = touched && !isValidEmail(email) ? t.auth.errors.emailInvalid : undefined;
  const passErr = touched && !isValidPassword(password) ? t.auth.errors.passwordShort : undefined;

  const submit = () => {
    setTouched(true);
    if (isValidEmail(email) && isValidPassword(password)) void signIn(email, password);
  };

  return (
    <AuthScreen title={t.auth.signInTitle} subtitle={t.auth.signInSubtitle}>
      <Field
        label={t.auth.email}
        value={email}
        onChangeText={setEmail}
        error={emailErr}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <Field
        label={t.auth.password}
        value={password}
        onChangeText={setPassword}
        error={passErr}
        secureTextEntry
        autoComplete="password"
      />
      <ErrorText>{authErrorMessage(error)}</ErrorText>
      <Button label={t.auth.signIn} onPress={submit} disabled={busy} />
      <Button
        label={t.auth.forgotLink}
        variant="link"
        onPress={() => router.push('/forgot-password')}
      />
      {/* Visual only; real providers arrive with Supabase (Faz 4). */}
      <Button label={t.auth.apple} variant="secondary" onPress={() => {}} />
      <Button label={t.auth.google} variant="secondary" onPress={() => {}} />
      <Button label={t.auth.toSignUp} variant="link" onPress={() => router.push('/sign-up')} />
      <Button label={t.auth.toJoin} variant="link" onPress={() => router.push('/join')} />
    </AuthScreen>
  );
}
