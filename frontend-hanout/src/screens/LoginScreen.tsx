/**
 * Login Screen - Hanout POS UI
 * Design System: Master.md tokens
 * WCAG 2.2 AA Compliant, RTL Support
 */

import { View, Text, TextInput, StyleSheet, Pressable, Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native'
import { useState } from 'react'
import { PaymentButton } from '../components/ui/PaymentButton'
import { useTranslation } from 'react-i18next'
import { useRTL } from '../hooks/useRTL'
import { colors } from '../theme/colors'

interface LoginCredentials {
  email: string
  password: string
}

export function LoginScreen({ onLogin }: { onLogin: (email: string, password: string) => Promise<void> }) {
  const [credentials, setCredentials] = useState<LoginCredentials>({ email: '', password: '' })
  const [loading, setLoading] = useState(false)
  const { t, i18n } = useTranslation()
  const { isRTL: rtlMode, directionStyle } = useRTL()

  const handleLogin = async () => {
    if (!credentials.email || !credentials.password) {
      Alert.alert(t('validation.required_fields'))
      return
    }

    setLoading(true)
    try {
      await onLogin(credentials.email, credentials.password)
    } catch (error) {
      Alert.alert(t('login.failed'), t('login.invalid_credentials'))
    } finally {
      setLoading(false)
    }
  }

  const changeLanguage = (lang: 'en' | 'es' | 'fr' | 'ar') => {
    i18n.changeLanguage(lang)
  }

  return (
    <KeyboardAvoidingView
      style={styles.keyboardAvoid}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.logoContainer}>
          <Text style={styles.logo}>HANOUT</Text>
          <Text style={styles.tagline}>{t('pos.tagline')}</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.title}>{t('login.title')}</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('login.email')}</Text>
            <TextInput
              style={styles.input}
              placeholder={t('login.email_placeholder')}
              value={credentials.email}
              onChangeText={(v) => setCredentials({ ...credentials, email: v })}
              keyboardType="email-address"
              autoCapitalize="none"
              accessibilityLabel={t('login.email')}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>{t('login.password')}</Text>
            <TextInput
              style={styles.input}
              placeholder={t('login.password_placeholder')}
              value={credentials.password}
              onChangeText={(v) => setCredentials({ ...credentials, password: v })}
              secureTextEntry
              accessibilityLabel={t('login.password')}
            />
          </View>

          <PaymentButton
            amount={0}
            onPress={handleLogin}
            disabled={loading}
            testID="login-button"
          />
        </View>

        <View style={styles.langSelector}>
          {(['en', 'es', 'fr', 'ar'] as const).map((lang) => (
            <Pressable
              key={lang}
              onPress={() => changeLanguage(lang)}
              style={({ pressed }) => [
                styles.langButton,
                pressed && styles.langPressed,
                i18n.language === lang && styles.langActive,
              ]}>
              <Text style={styles.langText}>{lang.toUpperCase()}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  keyboardAvoid: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    backgroundColor: colors.background,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 48,
  },
  logo: {
    fontSize: 32,
    fontWeight: '800',
    color: colors.primary,
  },
  tagline: {
    fontSize: 14,
    color: colors.textMuted,
    marginTop: 4,
  },
  form: {
    width: '100%',
    maxWidth: 360,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 24,
    textAlign: 'center',
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.text,
    marginBottom: 8,
  },
  input: {
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
    minHeight: 48,
  },
  langSelector: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginTop: 32,
  },
  langButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: colors.bgCard,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 16,
  },
  langPressed: {
    opacity: 0.8,
  },
  langActive: {
    backgroundColor: colors.primary,
  },
  langText: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '500',
  },
})