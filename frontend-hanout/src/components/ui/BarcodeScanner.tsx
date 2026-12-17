/**
 * Barcode Scanner Component - Hanout POS UI
 * WCAG 2.2 AA Compliant, RTL Support, i18n Ready
 */

import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native'
import { useState, useEffect, useRef } from 'react'
import { Camera, CameraType, BarCodeScanningResult } from 'expo-camera'
import { useTranslation } from 'react-i18next'
import { colors } from '../../theme/colors'

interface BarcodeScannerProps {
  onBarcodeScanned: (barcode: string) => void
  onCancel: () => void
}

// Barcode types supported by expo-camera
const BARCODE_TYPES = [
  'upc',
  'upc_e',
  'ean8',
  'ean13',
  'code39',
  'code93',
  'code128',
  'pdf417',
  'qr',
  'aztec',
]

export function BarcodeScanner({ onBarcodeScanned, onCancel }: BarcodeScannerProps) {
  const { t } = useTranslation()
  const [hasPermission, setHasPermission] = useState<boolean | null>(null)
  const [isScanning, setIsScanning] = useState(true)
  const scannerRef = useRef<Camera>(null)

  useEffect(() => {
    (async () => {
      const { status } = await Camera.requestCameraPermissionsAsync()
      setHasPermission(status === 'granted')
    })()
  }, [])

  const handleBarcodeScanned = (result: BarCodeScanningResult) => {
    if (!isScanning) return

    setIsScanning(false)

    setTimeout(() => {
      setIsScanning(true)
      onBarcodeScanned(result.data)
    }, 500)
  }

  const onCameraReady = () => {
    // Camera is ready
  }

  if (hasPermission === null) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loading}>{t('scanner.loading')}</Text>
      </View>
    )
  }

  if (hasPermission === false) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{t('scanner.permission_denied')}</Text>
        <Pressable onPress={onCancel} style={styles.button}>
          <Text style={styles.buttonText}>{t('scanner.cancel')}</Text>
        </Pressable>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <Camera
        ref={scannerRef}
        style={styles.camera}
        type={CameraType.back}
        barCodeScannerSettings={{
          barCodeTypes: BARCODE_TYPES as any,
          interval: 0,
        }}
        onBarCodeScanned={isScanning ? handleBarcodeScanned : undefined}
        onCameraReady={onCameraReady}
      >
        <View style={styles.overlay}>
          <View style={styles.scannerArea} />
          <Pressable onPress={onCancel} style={styles.cancelButton}>
            <Text style={styles.cancelText}>{t('scanner.cancel')}</Text>
          </Pressable>
        </View>
      </Camera>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  camera: {
    flex: 1,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.bgCard,
  },
  loading: {
    fontSize: 16,
    color: colors.textMuted,
    marginTop: 12,
  },
  error: {
    fontSize: 16,
    color: colors.error,
    textAlign: 'center',
    marginHorizontal: 20,
    marginBottom: 20,
  },
  button: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: colors.primary,
    borderRadius: 8,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.buttonText,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  scannerArea: {
    flex: 1,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    marginHorizontal: 40,
    marginBottom: 100,
  },
  cancelButton: {
    backgroundColor: colors.bgCard,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 30,
  },
  cancelText: {
    fontSize: 14,
    color: colors.text,
    fontWeight: '600',
  },
})

export default BarcodeScanner