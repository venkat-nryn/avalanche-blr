import './globals.css'
import { Inter } from 'next/font/google'
import Link from 'next/link'
import { WalletButton } from '@/components/WalletButton'
import { Badge } from '@/components/ui/badge'

const inter = Inter({ subsets: ['latin'] })

export const metadata = {
  title: 'EV ChargePay Dashboard',
  description: 'Electric Vehicle Charging Payment System',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <div className="min-h-screen bg-gray-50">
          {/* Top Navigation */}
          <header className="bg-white shadow-sm border-b">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="flex justify-between items-center h-16">
                {/* Brand */}
                <div className="flex items-center">
                  <h1 className="text-xl font-bold text-gray-900">EV ChargePay</h1>
                </div>
                
                {/* Navigation Links */}
                <nav className="flex items-center space-x-4">
                  <Link href="/" className="text-gray-700 hover:text-gray-900 px-3 py-2 rounded-md text-sm font-medium">
                    Dashboard
                  </Link>
                  <Link href="/admin" className="text-gray-700 hover:text-gray-900 px-3 py-2 rounded-md text-sm font-medium">
                    Admin
                  </Link>
                  <WalletButton />
                  <Badge variant="info">
                    Demo | Fuji-ready
                  </Badge>
                </nav>
              </div>
            </div>
          </header>

          {/* Main Content */}
          <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {children}
          </main>

          {/* Footer */}
          <footer className="bg-white border-t mt-12">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
              <div className="text-center">
                <button className="text-sm text-blue-600 hover:text-blue-500">
                  Why two chains?
                </button>
              </div>
            </div>
          </footer>
        </div>
      </body>
    </html>
  )
}
