import {Instrument_Sans, Instrument_Serif} from 'next/font/google'
import './globals.css'

// the launch video's typefaces: Instrument Serif for headlines, Instrument Sans for text
const serif = Instrument_Serif({subsets: ['latin'], weight: '400', variable: '--serif', display: 'swap'})
const sans = Instrument_Sans({subsets: ['latin'], variable: '--sans', display: 'swap'})

const TITLE = 'Mesis: free 3D apparel mockups and tech packs from your own design'
const DESC = 'Put your own artwork on real 3D garments, then export photo-ready mockups, 300 DPI print files and a factory-ready tech pack. 17 garments, no generative AI, no watermark. Free and open source for Windows and Mac.'

export const metadata = {
  metadataBase: new URL('https://mesis.kaluroos.me'),
  title: TITLE,
  description: DESC,
  applicationName: 'Mesis',
  authors: [{name: 'kaluroos', url: 'https://kaluroos.me'}],
  creator: 'kaluroos',
  keywords: ['apparel mockup', '3D mockup generator', 't-shirt mockup', 'hoodie mockup', 'tech pack', 'print file', 'clothing brand', 'merch mockup', 'free mockup software', 'no AI mockup'],
  alternates: {canonical: '/'},
  openGraph: {title: TITLE, description: 'Mockups, print files and a factory-ready tech pack from your own artwork. No generative AI. Free.', url: '/', siteName: 'Mesis', type: 'website', locale: 'en_US'},
  twitter: {card: 'summary_large_image', title: TITLE, description: 'Mockups, print files and a tech pack from your own artwork. No generative AI. Free.'},
  robots: {index: true, follow: true, googleBot: {'max-image-preview': 'large', 'max-video-preview': -1}},
  category: 'design',
}

export const viewport = {themeColor: '#f5f5f2'}

// Vercel Web Analytics (no cookies). A download click is logged as a visit to /download/<os>, so downloads show up by country, source and device
const TRACK = "window.va=window.va||function(){(window.vaq=window.vaq||[]).push([].slice.call(arguments))};addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a');if(!a)return;var h=a.getAttribute('href')||'',p=h.indexOf('/download/')===0?h:h.indexOf('docker')>-1?'/download/docker':'';if(p)va('pageview',{route:'/download/[os]',path:p})},true)"

export default function RootLayout({children}) {
  return <html lang="en" className={`${serif.variable} ${sans.variable}`}><body>{children}<script dangerouslySetInnerHTML={{__html: TRACK}} /><script defer src="/_vercel/insights/script.js" /></body></html>
}
