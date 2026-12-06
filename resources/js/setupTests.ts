import * as matchers from '@testing-library/jest-dom/matchers';
import ResizeObserver from 'resize-observer-polyfill';
import { expect, vi } from 'vitest';

expect.extend(matchers);

// Components call the global route() helper that the server injects into the page.
// Tests only need a stable URL per route name, not the real route table.
window.route = ((
    name: string,
    params?: Record<string, unknown> | string | number,
) => {
    const query =
        params && typeof params === 'object'
            ? new URLSearchParams(
                  Object.entries(params).map(([key, value]) => [
                      key,
                      String(value),
                  ]),
              ).toString()
            : params !== undefined
              ? `id=${params}`
              : '';

    return `/${name.replaceAll('.', '/')}${query ? `?${query}` : ''}`;
}) as typeof window.route;

Object.defineProperty(window, 'matchMedia', {
    writable: true,
    enumerable: true,
    value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: () => {},
        removeListener: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        dispatchEvent: () => false,
    }),
});

Object.defineProperty(window, 'scrollTo', {
    writable: true,
    enumerable: true,
    value: () => {},
});

beforeAll(() => {
    global.ResizeObserver = ResizeObserver;
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
    document.title = '';
});
