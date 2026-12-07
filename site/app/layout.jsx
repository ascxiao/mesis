import {Geist, Geist_Mono} from 'next/font/google'
import './globals.css'

const sans = Geist({subsets: ['latin'], variable: '--geist', display: 'swap'})
const mono = Geist_Mono({subsets: ['latin'], variable: '--geist-mono', display: 'swap'})

export const metadata = {
  metadataBase: new URL('https://mesis.kaluroos.me'),
  title: 'Mesis: your design on real 3D garments',
  description: 'Put your own artwork on real 3D garments, then export mockups, print files and a factory-ready tech pack. No generative AI. Free and open source for Windows, Mac and the browser.',
  openGraph: {title: 'Mesis: your design on real 3D garments', description: 'Mockups, print files and a factory-ready tech pack from your own artwork. No generative AI. Free.', url: '/', siteName: 'Mesis', type: 'website'},
  twitter: {card: 'summary_large_image'},
}

export const viewport = {themeColor: '#f5f5f2'}

export default function RootLayout({children}) {
  return <html lang="en" className={`${sans.variable} ${mono.variable}`}><body>{children}</body></html>
}
