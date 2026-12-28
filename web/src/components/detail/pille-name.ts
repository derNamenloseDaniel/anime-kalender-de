import { PLATFORMS } from '@shared/types.ts'
import { anbieterDesShops } from '../../lib/anbieter-des-wegs.ts'

/** Name eines Bezugswegs: über Prime immer „Prime Video“ (den Kanal sagt sein Zeichen, `PrimeZugaenge`), sonst der Name des Shops. */
export const shopName = (shop: string): string => (anbieterDesShops(shop).id === 'primevideo' ? PLATFORMS.primevideo.name : shop)
