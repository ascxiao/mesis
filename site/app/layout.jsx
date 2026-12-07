import {Instrument_Sans, Instrument_Serif} from 'next/font/google'
import './globals.css'

// the launch video's typefaces: Instrument Serif for headlines, Instrument Sans for text
const serif = Instrument_Serif({subsets: ['latin'], weight: '400', variable: '--serif', display: 'swap'})
const sans = Instrument_Sans({subsets: ['latin'], variable: '--sans', display: 'swap'})

export const metadata = {
  metadataBase: new URL('https://mesis.kaluroos.me'),
  title: 'Mesis: your design on real 3D garments',
  description: 'Put your own artwork on real 3D garments, then export mockups, print files and a factory-ready tech pack. No generative AI. Free and open source for Windows and Mac.',
  openGraph: {title: 'Mesis: your design on real 3D garments', description: 'Mockups, print files and a factory-ready tech pack from your own artwork. No generative AI. Free.', url: '/', siteName: 'Mesis', type: 'website'},
  twitter: {card: 'summary_large_image'},
}

export const viewport = {themeColor: '#f5f5f2'}

export default function RootLayout({children}) {
  return <html lang="en" className={`${serif.variable} ${sans.variable}`}><body>{children}</body></html>
}
