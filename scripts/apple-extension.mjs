/**
 * Apple's package asks the app for the ad blocking state over native messaging when its background starts.
 * Windows sets the state over DevTools, so the crx doesn't ask for the permission.
 * @param {{ permissions?: string[] }} manifest
 * @returns {object} the manifest for the Apple package
 */
export function appleManifest(manifest) {
    return { ...manifest, permissions: [...(manifest.permissions ?? []), 'nativeMessaging'] };
}
