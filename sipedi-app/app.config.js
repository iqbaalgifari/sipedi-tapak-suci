// Letakkan di root project, di samping app.json. Expo membaca app.json lebih dulu lalu
// memberikannya ke fungsi ini sebagai `config`, jadi app.json tidak perlu diubah.
//
// Hanya build dengan APP_VARIANT=preview (diatur di eas.json) yang boleh memakai HTTP biasa.
// Android 9 ke atas memblokir HTTP (cleartext) di build rilis, padahal backend lokalmu belum HTTPS.
// Build production tidak terpengaruh.
module.exports = ({ config }) => ({
    ...config,
    plugins: [
        ...(config.plugins ?? []),
        ...(process.env.APP_VARIANT === "preview"
            ? [["expo-build-properties", { android: { usesCleartextTraffic: true } }]]
            : []),
    ],
})