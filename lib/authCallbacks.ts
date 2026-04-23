// Callback compartido entre App.tsx y TwoFactorVerifyScreen
// Permite que App.tsx sepa cuándo el usuario completó la verificación 2FA
export const authCallbacks: { onTwoFactorVerified?: () => void } = {};
