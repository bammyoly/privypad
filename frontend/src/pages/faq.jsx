import React, { useState } from 'react';

const FAQItem = ({ question, answer }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="border-b border-white/5 last:border-none">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full py-6 flex justify-between items-center text-left hover:text-amber-400 transition-colors group"
      >
        <span className="text-lg md:text-xl font-bold tracking-tight text-gray-100">{question}</span>
        <div className={`w-8 h-8 rounded-full flex items-center justify-center border border-white/10 transition-all duration-300 ${isOpen ? 'bg-amber-400 border-amber-400 rotate-45' : 'bg-white/5'}`}>
          <span className={`text-xl ${isOpen ? 'text-black' : 'text-gray-500'}`}>+</span>
        </div>
      </button>
      <div
        className={`overflow-hidden transition-all duration-500 ease-in-out ${
          isOpen ? 'max-h-[500px] pb-8 opacity-100' : 'max-h-0 opacity-0'
        }`}
      >
        <p className="text-gray-400 leading-relaxed text-base md:text-lg max-w-2xl">
          {answer}
        </p>
      </div>
    </div>
  );
};

const FAQ = () => {
  const faqs = [
    {
      question: "What is PrivyPad?",
      answer: "PrivyPad is a confidential content contest arena. It allows creators to host contests for memes, art, and GIFs where the voting is private. This ensures the best content wins based on merit, not social hype."
    },
    {
      question: "How does FHE (Fully Homomorphic Encryption) work here?",
      answer: "FHE ensures the encryption of votes even before it reaches the blockchain without revealing any information. It also allows the easy decryption by the creator of the contest."
    },
    {
        question: "Why can't I see the vote leaderboard?",
        answer: "That's the 'Privy' advantage! By hiding the scores until the end, we eliminate the 'Bandwagon Effect.' People vote for what they actually like, rather than just following the crowd."
    },
    {
      question: "What content types are supported?",
      answer: "Currently, we support static images (JPG, PNG), animated GIFs, and short video clips. We are expanding to support more creative formats soon."
    },
    {
      question: "How do I upload my contents",
      answer: "Simply upload the required content on any preferred ipfs server and provide the link during submission."
    },
    {
      question: "How do I claim my rewards if I win?",
      answer: "Once the contest ends and the results are decrypted via the FHE protocol, the winner is announced. You can then connect your wallet and claim your prize directly from the smart contract."
    },
    {
      question: "Are there fees to host a contest?",
      answer: "Hosting a contest requires a small network fee (gas) to deploy the encrypted voting contract. PrivyPad may also take a small platform fee depending on the prize pool size."
    }
  ];

  return (
    <div className="min-h-screen bg-gray-900 text-white relative overflow-hidden pt-32 pb-20">
      
      {/* Background Mesh Gradients (Matching Home & Contests) */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full pointer-events-none">
        <div className="absolute top-[-5%] left-[-10%] w-[40%] h-[40%] bg-amber-400/10 blur-[120px] rounded-full"></div>
        <div className="absolute bottom-[-5%] right-[-10%] w-[40%] h-[40%] bg-blue-500/10 blur-[120px] rounded-full"></div>
      </div>

      <div className="max-w-4xl mx-auto px-6 relative z-10">
        
        {/* Header Section */}
        <div className="text-center mb-20">
          <h2 className="text-5xl md:text-7xl font-black mb-6 tracking-tighter">
            Got <span className="text-amber-400">Questions?</span>
          </h2>
          <p className="text-gray-400 text-sm md:text-base uppercase tracking-[0.3em] font-bold">
            Everything you need to know about the arena
          </p>
        </div>

        {/* FAQ Accordion List */}
        <div className="bg-gray-800/40 rounded-[2.5rem] p-6 md:p-12 border border-white/5 backdrop-blur-md shadow-2xl">
          {faqs.map((faq, index) => (
            <FAQItem key={index} question={faq.question} answer={faq.answer} />
          ))}
        </div>

        {/* Technical Explainer Card */}
        <div className="mt-20 p-10 rounded-[2.5rem] bg-gradient-to-br from-amber-400/10 to-transparent border border-amber-400/10 relative overflow-hidden group">
            <div className="relative z-10 flex flex-col md:flex-row items-center gap-8">
                <div className="flex-1 text-center md:text-left">
                    <h4 className="text-amber-400 font-black uppercase tracking-widest text-sm mb-3">The Technology</h4>
                    <p className="text-gray-300 text-lg font-medium leading-relaxed">
                        Our FHE protocol ensures that data remains encrypted even during computation. 
                        Nobody—not even the platform—can see the votes until the final reveal.
                    </p>
                </div>
                <div className="w-24 h-24 bg-amber-400/20 rounded-full flex items-center justify-center animate-pulse">
                    <svg className="w-12 h-12 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                </div>
            </div>
        </div>

        {/* Support Section */}
        <div className="mt-20 text-center">
          <p className="text-gray-500 mb-6 font-medium">Still can't find what you're looking for?</p>
          <button className="px-10 py-4 bg-white text-black font-black rounded-2xl hover:bg-amber-400 transition-all shadow-xl hover:-translate-y-1">
            Join our Discord
          </button>
        </div>

      </div>
    </div>
  );
};

export default FAQ;