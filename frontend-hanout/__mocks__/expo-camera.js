module.exports = {
  Camera: {
    requestCameraPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
    Constants: {
      BarCodeType: {
        upc: 'upc',
        upc_e: 'upc_e',
        ean8: 'ean8',
        ean13: 'ean13',
        code39: 'code39',
        code93: 'code93',
        code128: 'code128',
        pdf417: 'pdf417',
        qr: 'qr',
        aztec: 'aztec',
      },
    },
    useCameraPermissions: jest.fn(() => [{ status: 'granted', granted: true }, jest.fn()]),
  },
}