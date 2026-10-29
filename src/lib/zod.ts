import { z } from 'zod/mini'

/**
 * The app's Zod entry point. zod/mini keeps the bundle small but ships
 * without a locale, so English is registered here to keep the same error
 * messages full Zod gives. Import `z` from this module, not from 'zod'.
 */
z.config(z.locales.en())

export { z }
