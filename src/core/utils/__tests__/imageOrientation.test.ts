import { getUprightImageUri } from '../imageOrientation';

jest.mock('react-native', () => ({ NativeModules: {} }));

const { NativeModules } = require('react-native');

const PHOTO = 'file:///tmp/photo.jpg';
const COPY = 'file:///tmp/upright-1.jpg';

describe('getUprightImageUri', () => {
  afterEach(() => {
    delete NativeModules.AmityReactNativeSocialUiKit;
  });

  it('uploads the upright copy the native module makes', async () => {
    NativeModules.AmityReactNativeSocialUiKit = {
      normalizeImageOrientation: jest.fn().mockResolvedValue(COPY),
    };

    await expect(getUprightImageUri(PHOTO)).resolves.toBe(COPY);
    expect(
      NativeModules.AmityReactNativeSocialUiKit.normalizeImageOrientation
    ).toHaveBeenCalledWith(PHOTO);
  });

  it('uploads the original when the app has no native method yet', async () => {
    NativeModules.AmityReactNativeSocialUiKit = {};
    await expect(getUprightImageUri(PHOTO)).resolves.toBe(PHOTO);

    delete NativeModules.AmityReactNativeSocialUiKit;
    await expect(getUprightImageUri(PHOTO)).resolves.toBe(PHOTO);
  });

  it('uploads the original when the copy fails', async () => {
    NativeModules.AmityReactNativeSocialUiKit = {
      normalizeImageOrientation: jest.fn().mockRejectedValue(new Error('io')),
    };

    await expect(getUprightImageUri(PHOTO)).resolves.toBe(PHOTO);
  });
});
