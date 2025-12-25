import React, { useEffect, useState } from 'react'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { assets } from '../assets/assets'
import { Link, useLocation } from 'react-router-dom'

const Navbar = () => {
    const [showMobileMenu, setShowMobileMenu] = useState(false);
    const location = useLocation();

    useEffect(() => {
        if(showMobileMenu) {
            document.body.style.overflow = 'hidden'
        } else {
            document.body.style.overflow = 'auto'
        }
        return()=> {
            document.body.style.overflow = 'auto'
        }
    }, [showMobileMenu])

    const isActive = (path) => location.pathname === path;

  return (
    <div className='fixed top-0 left-0 w-full z-50 backdrop-blur-md bg-gray-900/60 border-b border-white/5'>
        <div className='container mx-auto flex justify-between items-center py-4 px-6 md:px-12 lg:px-20'>
            
            <Link to="/" className="flex items-center gap-2 group">
                <div className="w-9 h-9 bg-amber-400 rounded-xl flex items-center justify-center font-black text-black text-xl shadow-lg shadow-amber-400/20 group-hover:scale-105 transition-transform">
                    P
                </div>
                <span className="text-2xl font-black tracking-tighter text-white">
                    Privy<span className="text-amber-400">Pad</span>
                </span>
            </Link>

            {/* Desktop Navigation */}
            <ul className='hidden md:flex gap-8 text-sm font-bold items-center uppercase tracking-widest'>
                <Link to="/" className={`transition-colors ${isActive('/') ? 'text-amber-400' : 'text-gray-400 hover:text-white'}`}>
                    Home
                </Link>
                <Link to='/contests' className={`transition-colors ${isActive('/contests') ? 'text-amber-400' : 'text-gray-400 hover:text-white'}`}>
                    Explore
                </Link>
                <Link to='/create' className={`transition-colors ${isActive('/create') ? 'text-amber-400' : 'text-gray-400 hover:text-white'}`}>
                    Launch
                </Link>
                <Link to='/faq' className={`transition-colors ${isActive('/faq') ? 'text-amber-400' : 'text-gray-400 hover:text-white'}`}>
                    FAQ
                </Link>
            </ul>
            
            <div className='flex items-center gap-3 md:gap-4'>
                <ConnectButton.Custom>
                    {({
                        account,
                        chain,
                        openAccountModal,
                        openChainModal,
                        openConnectModal,
                        mounted,
                    }) => {
                        const ready = mounted;
                        const connected = ready && account && chain;

                        return (
                            <div
                                {...(!ready && {
                                    'aria-hidden': true,
                                    'style': { opacity: 0, pointerEvents: 'none', userSelect: 'none' },
                                })}
                            >
                                {(() => {
                                    if (!connected) {
                                        return (
                                            <button
                                                onClick={openConnectModal}
                                                type="button"
                                                className="px-5 py-2 md:px-6 md:py-2.5 text-xs md:text-sm font-black rounded-xl bg-amber-400 text-black hover:bg-amber-300 transition-all duration-300"
                                            >
                                                Connect
                                            </button>
                                        );
                                    }

                                    if (chain.unsupported) {
                                        return (
                                            <button 
                                                onClick={openChainModal} 
                                                type="button" 
                                                className="px-4 py-2 text-xs font-bold rounded-xl bg-red-500 text-white shadow-lg shadow-red-500/20"
                                            >
                                                Wrong Network
                                            </button>
                                        );
                                    }

                                    return (
                                        <div className="flex items-center gap-2">
                                            {/* Restored Network/Chain Button */}
                                            <button
                                                onClick={openChainModal}
                                                type="button"
                                                className="flex items-center px-3 py-2 text-[10px] md:text-xs font-bold rounded-xl bg-gray-800 border border-gray-700 hover:border-gray-500 text-gray-300 transition-all"
                                            >
                                                {chain.hasIcon && (
                                                    <div className="w-4 h-4 mr-2 overflow-hidden rounded-full">
                                                        <img alt={chain.name} src={chain.iconUrl} className="w-full h-full" />
                                                    </div>
                                                )}
                                                <span className="hidden sm:inline">{chain.name}</span>
                                            </button>

                                            {/* Account/Wallet Address Button */}
                                            <button
                                                onClick={openAccountModal}
                                                type="button"
                                                className="px-4 py-2 text-xs md:text-sm font-black rounded-xl bg-white text-black hover:bg-gray-200 transition-all shadow-md"
                                            >
                                                {account.displayName}
                                            </button>
                                        </div>
                                    );
                                })()}
                            </div>
                        );
                    }}
                </ConnectButton.Custom>

                {/* Mobile Toggle Button */}
                <button 
                    onClick={() => setShowMobileMenu(true)} 
                    className="p-2 md:hidden bg-gray-800 rounded-lg border border-gray-700 active:scale-95 transition-transform"
                >
                    <img src={assets.menu_icon} className="w-5 filter invert" alt='Menu' />
                </button>
            </div>

            {/* --- FORCED SOLID MOBILE MENU OVERLAY --- */}
            <div 
                className={`fixed inset-0 h-screen w-screen z-[999] transition-transform duration-500 ease-in-out ${showMobileMenu ? 'translate-x-0' : 'translate-x-full'} md:hidden`}
                style={{ backgroundColor: '#0a0a0b' }}
            >
                
                {/* Mobile Header */}
                <div className='flex justify-between items-center p-6 border-b border-white/5'>
                    <div className="flex items-center gap-2">
                         <div className="w-8 h-8 bg-amber-400 rounded-lg flex items-center justify-center font-black text-black text-sm">P</div>
                         <span className="text-xl font-black text-white tracking-tighter">PrivyPad</span>
                    </div>
                    <button 
                        onClick={() => setShowMobileMenu(false)} 
                        className="p-2 bg-white/10 rounded-full"
                    >
                        <img 
                            src={assets.cross_icon} 
                            className="w-5 filter invert"
                            alt='Close' 
                        />
                    </button>
                </div>
                
                {/* Mobile Navigation Links */}
                <nav className='flex flex-col items-center gap-3 mt-8 px-6'>
                    <Link 
                        onClick={() => setShowMobileMenu(false)} 
                        to='/' 
                        className={`w-full py-5 text-center text-xl font-bold rounded-2xl transition-all ${
                            isActive('/') 
                            ? 'text-amber-400 bg-amber-400/10 border border-amber-400/20' 
                            : 'text-white bg-white/5 border border-white/5'
                        }`}
                    >
                        Home
                    </Link>
                    <Link 
                        onClick={() => setShowMobileMenu(false)} 
                        to='/contests' 
                        className={`w-full py-5 text-center text-xl font-bold rounded-2xl transition-all ${
                            isActive('/contests') 
                            ? 'text-amber-400 bg-amber-400/10 border border-amber-400/20' 
                            : 'text-white bg-white/5 border border-white/5'
                        }`}
                    >
                        Explore
                    </Link>
                    <Link 
                        onClick={() => setShowMobileMenu(false)} 
                        to='/create' 
                        className={`w-full py-5 text-center text-xl font-bold rounded-2xl transition-all ${
                            isActive('/create') 
                            ? 'text-amber-400 bg-amber-400/10 border border-amber-400/20' 
                            : 'text-white bg-white/5 border border-white/5'
                        }`}
                    >
                        Launch Contest
                    </Link>
                    
                    <div className="w-full h-[1px] bg-white/5 my-6"></div>
                    
                    <a href='#' onClick={() => setShowMobileMenu(false)} className="text-gray-400 text-lg">Documentation</a>
                    <a href='#' onClick={() => setShowMobileMenu(false)} className="text-gray-400 text-lg">Rules & FAQ</a>
                </nav>

                {/* Footer Decor */}
                <div className="absolute bottom-12 left-0 w-full flex flex-col items-center">
                    <p className="text-gray-600 text-[10px] tracking-[0.3em] uppercase font-bold italic">PrivyPad Protocol</p>
                </div>
            </div>
        </div>
    </div>
  )
}

export default Navbar