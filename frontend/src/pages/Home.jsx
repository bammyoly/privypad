import React from 'react';
import { useNavigate } from 'react-router-dom';

const Home = () => {
  const navigate = useNavigate();
  const darkBg = "bg-gray-900"; 
  const accentColor = "amber-400"; 

  return (
    <div className={`min-h-screen ${darkBg} text-white font-sans`}>
      
      {/* 1. Hero Section */}
      <section className="pt-32 pb-20 md:pb-32 text-center relative overflow-hidden">
        {/* Subtle background glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-2/3 h-64 bg-sky-500/10 blur-[120px] rounded-full" />
        
        <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="inline-block px-4 py-1.5 mb-6 rounded-full border border-gray-700 bg-gray-800/50 text-sky-400 text-sm font-medium tracking-wide">
            Powered by Zama Fully Homomorphic Encryption
          </div>
          
          <h2 className="text-5xl md:text-7xl font-black leading-tight mb-6 tracking-tight">
            The World’s First <br />
            <span className={`text-${accentColor}`}>Confidential Arena</span>
          </h2>
          
          <p className="text-xl text-gray-400 mb-10 max-w-2xl mx-auto leading-relaxed">
            Host unbiased contests for memes, digital arts, and contents. 
            Votes are encrypted with Zama FHE, removing the bandwagon effect so the best work actually wins.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button 
              onClick={() => navigate('/create')}
              className="px-10 py-4 bg-sky-400 hover:bg-sky-300 text-black font-black rounded-2xl transition duration-300 shadow-xl shadow-sky-400/20 text-lg"
            >
              Launch a Contest
            </button>
            <button 
              onClick={() => navigate('/contests')}
              className="px-10 py-4 border-2 border-gray-700 hover:border-gray-500 text-white font-bold rounded-2xl transition duration-300 text-lg"
            >
              Explore Contests
            </button>
          </div>
        </div>
      </section>

      {/* 2. Features/Steps Section */}
      <section className="py-24 border-t border-gray-800 bg-gray-900/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h3 className="text-4xl font-black text-white mb-4">
              How <span className="text-sky-400">PrivyPad</span> Works
            </h3>
            <p className="text-gray-400">Three steps to a fair, encrypted competition.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
            {/* Step 1 */}
            <div className="group bg-gray-800/40 p-8 rounded-3xl border border-gray-700 hover:border-amber-400/50 transition-all duration-300">
              <div className={`text-5xl text-amber-400 font-black text-${accentColor}/20 group-hover:text-${accentColor}/100 transition-colors mb-4`}>01</div>
              <h4 className="text-2xl font-bold text-white mb-3">Define Your Vision</h4>
              <p className="text-gray-400 leading-relaxed">
                Set your theme—whether it's "Monday Morning Memes," "Cyberpunk Concept Art," or "Reaction GIFs." Define rewards and submission windows.
              </p>
            </div>
            
            {/* Step 2 */}
            <div className="group bg-gray-800/40 p-8 rounded-3xl border border-gray-700 hover:border-sky-400/50 transition-all duration-300">
              <div className="text-5xl font-black text-sky-400/20 group-hover:text-sky-400/100 transition-colors mb-4">02</div>
              <h4 className="text-2xl font-bold text-white mb-3">Encrypted Submissions</h4>
              <p className="text-gray-400 leading-relaxed">
                Creators upload their best work. Every entry is indexed and ready for the "Blind Test" where no one knows the score until the end.
              </p>
            </div>

            {/* Step 3 */}
            <div className="group bg-gray-800/40 p-8 rounded-3xl border border-gray-700 hover:border-emerald-400/50 transition-all duration-300">
              <div className="text-5xl font-black text-emerald-400/20 group-hover:text-emerald-400/100 transition-colors mb-4">03</div>
              <h4 className="text-2xl font-bold text-white mb-3">The Grand Reveal</h4>
              <p className="text-gray-400 leading-relaxed">
                Voting ends and the FHE protocol decrypts the winner. Rewards are automatically sent to the top creator. No bias, just pure talent.
              </p>
            </div>
          </div>
          
          <div className="text-center mt-20">
            <button
              onClick={() => navigate('/create')}
              className="group px-12 py-5 bg-white text-black text-xl font-black rounded-3xl shadow-2xl hover:bg-gray-200 transition duration-300 flex items-center gap-3 mx-auto"
            >
              Start Creating Now
              <span className="group-hover:translate-x-1 transition-transform">→</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;