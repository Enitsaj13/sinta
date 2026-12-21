import type { Film } from '../domain/catalog'

export const color = {
  booth: '#181614',
  ink: '#402722',
  ivory: '#F7F1E5',
  cream: '#FFF3E2',
  primary: '#A6231E',
  blush: '#EFBF91',
  muted: '#76554B',
  stage: '#E6D4BC',
  white: '#FFF9EF',
}
export const font = {
  normal: 'DMSans-Regular',
  bold: 'DMSans-Bold',
  heading: 'Georgia',
  journal: 'PlayfairDisplay-Italic',
  book: 'PlayfairDisplay-Regular',
  logo: 'PlayfairDisplay-BoldItalic',
}

// React Native on iOS reselects a face within the family by style and weight.
// Specify both traits explicitly, even when the font name includes “Italic”.
export const type = {
  italic: { fontFamily: font.heading, fontStyle: 'italic' },
  title: { fontFamily: font.heading, fontStyle: 'italic', fontSize: 27, letterSpacing: -1 },
  display: { fontFamily: font.logo, fontWeight: '700', fontStyle: 'italic', letterSpacing: -1.4 },
  journal: { fontFamily: font.journal, fontStyle: 'italic' },
  mono: { fontFamily: 'Menlo', letterSpacing: 1.5, textTransform: 'uppercase' },
} as const

// Highlights, midtones and shadows for the static Booth film controls.
export const filmSwatch = {
  velvet: ['#FFE0BE', '#D27659', '#842D30', '#37171E'],
  sepia: ['#FFF0C9', '#D9AB67', '#92602E', '#3A241C'],
  noir: ['#F6F6F5', '#ACACAC', '#555557', '#131315'],
  instant: ['#FFE9D6', '#EDAD9F', '#936977', '#493D51'],
  manila: ['#FFF2C6', '#F2BD79', '#B96847', '#562A2D'],
  honey: ['#FFF4A8', '#FAC451', '#C57017', '#56250E'],
  cocoa: ['#E8C4A1', '#AF7658', '#623728', '#231311'],
  pearl: ['#FFFFFF', '#DCDCDD', '#959599', '#4A4A4D'],
  linen: ['#FFFBE6', '#E8D4B8', '#BDAB90', '#756252'],
} as const satisfies Record<Film, readonly [string, string, string, string]>

export const spacing = { page: 22, row: 16, gap: 12, touch: 44 }
export const radius = { panel: 20, button: 26, sheet: 32 }
