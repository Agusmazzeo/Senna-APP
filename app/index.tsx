import { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { Colors, TextStyle, Spacing, Radius, Shadow, FontFamily } from '@shared/ui';
import { useAuthStore, LoginError } from '@store/authStore';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [focused, setFocused] = useState<'email' | 'password' | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const login = useAuthStore((s) => s.login);
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    if (token) router.replace('/(app)/menu');
  }, [token]);

  async function handleLogin() {
    if (!email.trim() || !password) {
      setError('Ingresá tu email y contraseña');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace('/(app)/menu');
    } catch (err) {
      setError(err instanceof LoginError ? err.message : 'Ocurrió un error inesperado');
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Logo */}
        <View style={styles.logoWrap}>
          <Text style={styles.logo}>
            Sen<Text style={styles.logoAccent}>na</Text>
          </Text>
          <Text style={styles.logoSub}>Plataforma de fotografía de vehículos</Text>
        </View>

        {/* Form */}
        <View style={styles.form}>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>CORREO ELECTRÓNICO</Text>
            <TextInput
              style={[styles.input, focused === 'email' && styles.inputFocused]}
              placeholder="usuario@empresa.com"
              placeholderTextColor={Colors.textMuted}
              value={email}
              onChangeText={setEmail}
              onFocus={() => setFocused('email')}
              onBlur={() => setFocused(null)}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              returnKeyType="next"
              editable={!loading}
            />
          </View>
          <View style={styles.field}>
            <Text style={styles.fieldLabel}>CONTRASEÑA</Text>
            <TextInput
              style={[styles.input, focused === 'password' && styles.inputFocused]}
              placeholder="••••••••"
              placeholderTextColor={Colors.textMuted}
              value={password}
              onChangeText={setPassword}
              onFocus={() => setFocused('password')}
              onBlur={() => setFocused(null)}
              secureTextEntry
              returnKeyType="done"
              onSubmitEditing={handleLogin}
              editable={!loading}
            />
          </View>

          {error != null && <Text style={styles.errorText}>{error}</Text>}

          <TouchableOpacity
            style={[styles.btn, loading && styles.btnDisabled]}
            onPress={handleLogin}
            activeOpacity={0.8}
            disabled={loading}
          >
            {loading
              ? <ActivityIndicator color={Colors.white} size="small" />
              : <Text style={styles.btnText}>Iniciar sesión</Text>
            }
          </TouchableOpacity>
        </View>

        {/* Help */}
        <Text style={styles.help}>¿Problemas de acceso? Contacta con tu administrador</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.canvas },
  container: {
    flexGrow: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Spacing['2xl'],
    paddingVertical: Spacing['4xl'],
  },
  logoWrap: { alignItems: 'flex-start', paddingTop: Spacing['3xl'] },
  logo: {
    fontFamily: FontFamily.sansExtraBold,
    fontSize: 32,
    letterSpacing: -1,
    color: Colors.textPrimary,
  },
  logoAccent: { color: Colors.accent },
  logoSub: { ...TextStyle.body, color: Colors.textSecondary, marginTop: Spacing.xs },
  form: { gap: Spacing.base },
  field: { gap: 6 },
  fieldLabel: { ...TextStyle.label, color: Colors.textSecondary },
  input: {
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingVertical: Spacing.base,
    paddingHorizontal: Spacing.base,
    backgroundColor: Colors.surface,
    fontFamily: FontFamily.mono,
    fontSize: 13,
    color: Colors.textPrimary,
    ...Shadow.sm,
  },
  inputFocused: {
    borderColor: Colors.accent,
    shadowColor: Colors.accent,
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  errorText: { ...TextStyle.bodySmall, color: Colors.danger, textAlign: 'center' },
  btn: {
    backgroundColor: Colors.accent,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
  },
  btnDisabled: { opacity: 0.6 },
  btnText: { fontFamily: FontFamily.sansBold, fontSize: 15, color: Colors.white },
  help: { ...TextStyle.caption, color: Colors.textMuted, textAlign: 'center' },
});
