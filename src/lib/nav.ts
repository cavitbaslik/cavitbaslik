import { router, type Href } from 'expo-router';

/** Navigates to a path string without depending on generated typed routes. */
export const go = (path: string) => router.push(path as Href);
export const replace = (path: string) => router.replace(path as Href);
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/' as Href));
