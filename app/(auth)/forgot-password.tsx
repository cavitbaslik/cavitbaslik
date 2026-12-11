import { useRouter } from 'expo-router';
import { useState } from 'react';

import { t } from '@/i18n';
import { AuthScreen, Button, ErrorText, Field } from '@/features/auth/AuthForm';
import { authErrorMessage } from '@/features/auth/errorMessage';
import { useAuthStore } from '@/features/auth/store';
import { isValidEmail } from '@/features/auth/validation';

export default function ForgotPassword() {
  const router = useRouter();
  const { requestPasswordReset, busy, error } = useAuthStore();
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    setTouched(true);
    if (isValidEmail(email)) setSent(await requestPasswordReset(email));
  };

  return (
    <AuthScreen
      title={t.auth.forgotTitle}
      subtitle={sent ? t.auth.forgotSent : t.auth.forgotSubtitle}
    >
      <Field
        label={t.auth.email}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        error={touched && !isValidEmail(email) ? t.auth.errors.emailInvalid : undefined}
      />
      <ErrorText>{authErrorMessage(error)}</ErrorText>
      <Button label={t.auth.sendLink} onPress={() => void submit()} disabled={busy} />
      <Button label={t.auth.toSignIn} variant="link" onPress={() => router.replace('/sign-in')} />
    </AuthScreen>
  );
}
