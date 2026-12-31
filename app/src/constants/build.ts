// The demo build (EXPO_PUBLIC_DEMO_BUILD=1) keeps the developer tools and the
// screens for features that aren't ready yet. Store builds leave them out.
export const DEMO_BUILD: boolean = __DEV__ || process.env.EXPO_PUBLIC_DEMO_BUILD === '1';
