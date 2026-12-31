import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Vivantia Nova mobile (Android + iOS phones).
 *
 * webDir points at the Angular production build of apps/web
 * (apps/web/project.json: outputPath.base = "dist/apps/web", browser = "",
 * production baseHref = "./" — relative asset URLs, required inside the
 * Capacitor WebView). Build the web app first, then `npx cap sync`.
 *
 * Brand: gold V (#FFDF92 -> #EBBB66 -> #D19841) on ink #05070D.
 * See docs/mobile.md for build/sign/store steps.
 */
const config: CapacitorConfig = {
    appId: 'com.vivantianova.app',
    appName: 'Vivantia Nova',
    webDir: '../../dist/apps/web',
    backgroundColor: '#05070dff',
    server: {
        // Keep the app on its own origin; user-supplied IPTV sources are
        // loaded by the player, never bundled. Do not set server.url in
        // production builds (store review rejects remote-code shells).
        androidScheme: 'https',
        iosScheme: 'capacitor',
        hostname: 'localhost',
        cleartext: false,
    },
    android: {
        backgroundColor: '#05070dff',
        // Mixed content stays blocked by default; user streams over plain
        // http will need the native player (docs/mobile.md roadmap), not a
        // blanket cleartext/mixed-content allowance.
        allowMixedContent: false,
    },
    ios: {
        backgroundColor: '#05070dff',
        contentInset: 'always',
        // HTML5 video plays inline: Capacitor 9 hardcodes
        // WKWebViewConfiguration.allowsInlineMediaPlayback = true.
    },
    plugins: {
        SplashScreen: {
            launchShowDuration: 1200,
            launchAutoHide: true,
            backgroundColor: '#05070dff',
            androidSplashResourceName: 'splash',
            androidScaleType: 'CENTER_CROP',
            showSpinner: false,
            splashFullScreen: true,
            splashImmersive: true,
        },
        StatusBar: {
            // Light (white) status-bar text/icons on the ink background.
            style: 'DARK',
            backgroundColor: '#05070dff',
            overlaysWebView: false,
        },
    },
};

export default config;
