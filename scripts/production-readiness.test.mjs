import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseApiError } from '../src/services/apiError.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

test('app.json memiliki identitas aplikasi, versi, dan plugin permission yang lengkap', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'app.json'), 'utf8'));
  const expo = appJson.expo;

  assert.ok(expo.name, 'expo.name harus diisi');
  assert.ok(expo.version, 'expo.version harus diisi');
  assert.ok(expo.android?.package, 'android.package harus diisi');
  assert.ok(expo.ios?.bundleIdentifier, 'ios.bundleIdentifier harus diisi');
  assert.ok(expo.android?.versionCode >= 1, 'android.versionCode harus >= 1');
  assert.ok(expo.ios?.buildNumber, 'ios.buildNumber harus diisi');

  const pluginNames = (expo.plugins || []).map((p) => (Array.isArray(p) ? p[0] : p));
  assert.ok(pluginNames.includes('expo-location'), 'Plugin expo-location harus terdaftar');
  assert.ok(pluginNames.includes('expo-image-picker'), 'Plugin expo-image-picker harus terdaftar');
  assert.ok(pluginNames.includes('expo-notifications'), 'Plugin expo-notifications harus terdaftar');
});

test('eas.json memisahkan konfigurasi development dan production dengan aman', () => {
  const easJson = JSON.parse(fs.readFileSync(path.join(rootDir, 'eas.json'), 'utf8'));
  const prod = easJson.build?.production;

  assert.ok(prod, 'Profile production harus ada di eas.json');
  assert.equal(prod.env?.EXPO_PUBLIC_APP_ENV, 'production');
  assert.equal(prod.env?.EXPO_PUBLIC_DEBUG_MODE, 'false');
  assert.equal(prod.env?.EXPO_PUBLIC_USE_FORCE_MOCK, 'false');
  assert.ok(
    prod.env?.EXPO_PUBLIC_API_URL?.startsWith('https://'),
    'EXPO_PUBLIC_API_URL production harus HTTPS'
  );
});

test('parseApiError menangani error 401, 500, timeout, dan network dengan pesan aman', () => {
  const err401 = parseApiError({ response: { status: 401, data: {} } });
  assert.equal(err401.statusCode, 401);
  assert.equal(err401.isNetworkError, false);

  const err500 = parseApiError({ response: { status: 500, data: { message: 'SQL Error' } } });
  assert.equal(err500.statusCode, 500);
  assert.ok(!err500.message.includes('SQL'), 'Detail internal server tidak boleh bocor ke user');

  const errTimeout = parseApiError({ code: 'ECONNABORTED', message: 'timeout of 5000ms exceeded' });
  assert.equal(errTimeout.code, 'TIMEOUT');
  assert.equal(errTimeout.isNetworkError, true);

  const errNetwork = parseApiError({ code: 'ERR_NETWORK', request: {} });
  assert.equal(errNetwork.code, 'NETWORK_ERROR');
  assert.equal(errNetwork.isNetworkError, true);
});
