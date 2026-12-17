/**
 * Mock for react-native
 * Used to avoid ESM issues with Jest
 */

const React = require('react');

// Basic React Native components
const View = ({ children, ...props }) => React.createElement('View', props, children);
const Text = ({ children, ...props }) => React.createElement('Text', props, children);
const StyleSheet = {
  create: (styles) => styles,
  absoluteFill: {},
  absoluteFillObject: {},
  flatten: (style) => style || {},
  hairlineWidth: 1,
  rouseless: false,
};

// Pressable mock - renders as button when accessibilityRole is 'button' for testing compatibility
const Pressable = ({ children, onPress, accessibilityRole, ...props }) => {
  const childProps = {};
  if (onPress) {
    childProps.onPress = onPress;
  }
  // For testing compatibility, render as button element when accessibilityRole is 'button'
  if (accessibilityRole === 'button') {
    const buttonProps = { ...props, role: 'button', type: 'button' };
    return React.createElement('button', buttonProps, React.Children.map(children, child =>
      React.cloneElement(child, childProps)));
  }
  return React.createElement('Pressable', props, React.Children.map(children, child =>
    React.cloneElement(child, childProps)));
};

const ScrollView = ({ children, ...props }) => React.createElement('ScrollView', props, children);
const FlatList = ({ data, renderItem, keyExtractor, ...props }) => {
  if (!data || data.length === 0) return null;
  return React.createElement('ScrollView', props,
    data.map((item, index) =>
      React.createElement(View, { key: keyExtractor ? keyExtractor(item, index) : index },
        renderItem({ item, index })
      )
    )
  );
};
const ActivityIndicator = ({ size, color, ...props }) =>
  React.createElement('ActivityIndicator', { ...props, size: size || 'large', color: color || '#000000' });
const Image = ({ source, style, ...props }) => {
  const uri = typeof source === 'object' ? source.uri : source;
  return React.createElement('img', { src: uri, style, ...props });
};
const TextInput = ({ onChangeText, value, placeholder, ...props }) =>
  React.createElement('input', { type: 'text', value, onChange: (e) => onChangeText && onChangeText(e.target.value), placeholder, ...props });
const Modal = ({ visible, children, onRequestClose, ...props }) => {
  if (!visible) return null;
  return React.createElement('div', { ...props, style: { display: 'flex', position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 } }, children);
};
const Alert = {
  alert: (title, message, buttons, options) => {
    console.log('Alert:', title, message, buttons, options);
  },
};
const Dimensions = {
  get: (key) => ({ width: 100, height: 100 }),
};
const Platform = {
  OS: 'ios',
  Version: 0,
};
const PixelRatio = {
  get: () => 2,
};
const SparseArray = class SparseArray {
  constructor() { this.array = []; }
  add(item) { this.array.push(item); }
  get(index) { return this.array[index]; }
};
const NativeModules = {};
const NativeEventManager = class NativeEventManager {
  addListener = jest.fn();
  removeListener = jest.fn();
};
const NativeAnimationException = class NativeAnimationException extends Error {
  constructor(message) { super(message); }
};
const NativeAppearance = {
  getColorScheme: () => 'light',
};
const NativeEventEmitter = class NativeEventEmitter {
  addListener = jest.fn();
  removeListener = jest.fn();
};

// Expo Camera mock
const Camera = {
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
  requestCameraPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'granted' })),
  useCameraPermissions: jest.fn(() => [{ status: 'granted', granted: true }, jest.fn()]),
};

// CameraType enum
const CameraType = {
  back: 'back',
  front: 'front',
};

// FlashMode enum
const FlashMode = {
  on: 'on',
  off: 'off',
  auto: 'auto',
  torch: 'torch',
};

// I18nManager for RTL support
const I18nManager = {
  isRTL: false,
  forceRTL: jest.fn(),
  allowRTL: jest.fn(),
  flipAndUpdateLayout: jest.fn(),
};

// Mock react-native exports
module.exports = {
  // Components
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  FlatList,
  ActivityIndicator,
  Image,
  TextInput,
  Modal,
  SafeAreaView: View,
  KeyboardAvoidingView: View,
  TouchableOpacity: Pressable,
  TouchableHighlight: Pressable,
  TouchableNativeFeedback: Pressable,
  TouchableWithoutFeedback: Pressable,
  VirtualizedList: FlatList,
  SectionList: FlatList,
  ImageBackground: ({ children, ...props }) => React.createElement('div', props, children),
  Keyboard: {
    dismiss: jest.fn(),
    addListener: jest.fn(),
    removeListener: jest.fn(),
  },
  Linking: {
    openURL: jest.fn(() => Promise.resolve()),
    canOpenURL: jest.fn(() => Promise.resolve(true)),
  },
  Platform,
  Dimensions,
  PixelRatio,
  SparseArray,
  NativeModules,
  NativeEventEmitter,
  NativeAnimationException,
  NativeAppearance,
  NativeEventManager,
  Alert,
  I18nManager,
  findNodeHandle: jest.fn(),

  // Expo Camera
  Camera,
  CameraType,
  FlashMode,

  // Default export
  default: {
    View,
    Text,
    StyleSheet,
    Pressable,
    ScrollView,
    FlatList,
    ActivityIndicator,
    Image,
    TextInput,
    Modal,
    Alert,
    Platform,
    Dimensions,
    PixelRatio,
    I18nManager,
  },
};