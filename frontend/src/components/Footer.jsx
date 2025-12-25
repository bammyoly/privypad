import React from 'react'

const Footer = () => {
  return (
    <div>
      <footer className="bg-black py-12 border-t border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-sky-400 rounded-lg flex items-center justify-center font-black text-black">P</div>
              <span className="text-xl font-black tracking-tighter text-white">PrivyPad</span>
            </div>
            <div className="text-gray-500 text-sm font-mono">
              &copy; {new Date().getFullYear()} PRIVYPAD PROTOCOL. SECURE. PRIVATE. UNBIASED.
            </div>
            <div className="flex gap-6 text-gray-400 text-sm">
              <a href="#" className="hover:text-white">Docs</a>
              <a href="#" className="hover:text-white">Twitter</a>
              <a href="#" className="hover:text-white">Github</a>
            </div>
          </div>
        </div>
      </footer>

    </div>
  )
}

export default Footer
