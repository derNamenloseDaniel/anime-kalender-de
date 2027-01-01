import { options } from 'preact'

/**
 * Preact setzt Attribute in der Reihenfolge der Props: Stünde `src` vor `loading="lazy"`, lüde der Browser auch Bilder weit
 * unter dem Bildschirm sofort (gemessen 01.01.2027: 58 statt 6 Abrufe nach dem Leeren der Suche). React setzt `srcSet` und
 * `src` zuletzt; derselbe Rang gilt hier für jedes `img`.
 */
const davor = options.vnode
options.vnode = (vnode) => {
  davor?.(vnode)
  if (vnode.type !== 'img') return
  const { src, srcSet, ...rest } = vnode.props as Record<string, unknown>
  vnode.props = { ...rest, ...(srcSet === undefined ? {} : { srcSet }), ...(src === undefined ? {} : { src }) } as typeof vnode.props
}
