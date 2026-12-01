// APPFABRIK app kit. Apps import everything from './kit'.
// DO NOT EDIT inside an app: the kit is copied from templates/base and shared by all apps.
export * from './types';
export * from './storage';
export * from './utils';
export * from './theme';
export * from './ui';
export * from './fields';
export * from './game';
export { useConfig } from './context';
export { KitApp } from './KitApp';
export { SettingsScreen } from './SettingsScreen';
// Bequemlichkeit: haeufige React-Native-Bausteine auch direkt aus dem Kit importierbar
export {
  Text, View, ScrollView, FlatList, Pressable, TouchableOpacity, StyleSheet, Alert, TextInput, Switch, Dimensions, Modal,
} from 'react-native';
export { useState, useEffect, useMemo, useCallback, useRef } from 'react';
