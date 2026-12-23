# PPFM private master controller

This is a separate Android application module for the phone-only owner/operator controller.
Its package is `com.ppfm.floodmap.operator`; it is not the public `com.ppfm.floodmap` app.

The app signs in through Supabase Auth, asks for a current code from a verified TOTP
authenticator app, and sends either `maintenance` or `deployed` to the protected
`operator-control` Edge Function. The function checks the existing `public.admins` allowlist and
the session's `aal2` claim before dispatching the server-side Pages release workflow. The app
never opens the public site, chooses a URL, or contains Cloudflare/GitHub deployment credentials.

On the first sign-in for an account with no verified TOTP factor, the controller starts the
Supabase Auth enrollment flow and shows the one-time setup key and `otpauth://` URI in memory.
Install Google Authenticator, choose **Enter setup key**, choose **Time based**, enter the key,
and submit the current six-digit code in the controller. The key is never written to device
storage. Later sign-ins skip enrollment and ask only for the current authenticator code.

Build from the `android/` directory:

```sh
./gradlew :operator:assembleDebug
```

The default build is inert: it renders the sign-in screen and does not make a network request
until an operator submits credentials or taps a live-mode control. The CI artifact is for private
installation/testing only; no APK is committed or published by this repository. Debug builds
allow screenshots for installation and support diagnostics; non-debug builds keep the controller
screen-protection flag enabled.
