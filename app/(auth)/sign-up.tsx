import { useRouter } from 'expo-router';
import { useState } from 'react';

import { t } from '@/i18n';
import { AuthScreen, Button, ErrorText, Field } from '@/features/auth/AuthForm';
import { authErrorMessage } from '@/features/auth/errorMessage';
import { useAuthStore } from '@/features/auth/store';
import { isValidEmail, isValidName, isValidPassword } from '@/features/auth/validation';

export default function SignUp() {
  const router = useRouter();
  const { signUp, busy, error } = useAuthStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const e = t.auth.errors;

  const submit = () => {
    setTouched(true);
    if (isValidName(name) && isValidEmail(email) && isValidPassword(password))
      void signUp(name, email, password);
  };

  return (
    <AuthScreen title={t.auth.signUpTitle}>
      <Field
        label={t.auth.name}
        value={name}
        onChangeText={setName}
        autoComplete="name"
        error={touched && !isValidName(name) ? e.nameRequired : undefined}
      />
      <Field
        label={t.auth.email}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        error={touched && !isValidEmail(email) ? e.emailInvalid : undefined}
      />
      <Field
        label={t.auth.password}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        error={touched && !isValidPassword(password) ? e.passwordShort : undefined}
      />
      <ErrorText>{authErrorMessage(error)}</ErrorText>
      <Button label={t.auth.signUp} onPress={submit} disabled={busy} />
      <Button label={t.auth.toSignIn} variant="link" onPress={() => router.replace('/sign-in')} />
    </AuthScreen>
  );
}
