import React, { useState } from 'react';
import { CustomerDashboard } from './components/customer/CustomerDashboard';
import { CompanyPortal } from './components/company/CompanyPortal';
import { AIChatWidget } from './components/ui/AIChatWidget';

const App: React.FC = () => {
  const [view, setView] = useState<'landing' | 'customer' | 'company'>('landing');

  return (
    <div className="min-h-screen bg-[#FDFBF7] font-sans text-stone-800">
      {/* Global AI Assistant */}
      <AIChatWidget />

      {/* Premium Header */}
      <header className={`sticky top-0 z-50 transition-all duration-300 ${view === 'landing' ? 'bg-[#FDFBF7]/80 backdrop-blur-md' : 'bg-stone-900 text-[#FDFBF7] shadow-lg'}`}>
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div 
            className="flex items-center gap-3 cursor-pointer group" 
            onClick={() => setView('landing')}
          >
            {/* Logo Mark */}
            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-serif font-bold text-xl border shadow-inner transition-colors duration-300 ${view === 'landing' ? 'bg-stone-900 text-[#FDFBF7] border-stone-800' : 'bg-[#FDFBF7] text-stone-900 border-transparent'}`}>
              I
            </div>
            <span className={`text-2xl font-serif font-bold tracking-tight transition-colors ${view === 'landing' ? 'text-stone-900' : 'text-[#FDFBF7]'}`}>
              Insure<span className="italic font-light">AI</span>
            </span>
          </div>
          {view !== 'landing' && (
            <button 
              onClick={() => setView('landing')}
              className="text-sm font-medium opacity-80 hover:opacity-100 transition-opacity border border-white/20 px-4 py-2 rounded-full"
            >
              Sign Out
            </button>
          )}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {view === 'landing' && (
          <div className="relative flex flex-col items-center justify-center py-12 lg:py-20 space-y-16 animate-fade-in overflow-hidden">
            
            {/* Background Decorative Elements (Spheres/Rings) */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-violet-100/40 rounded-full blur-3xl -z-10 pointer-events-none mix-blend-multiply"></div>
            <div className="absolute top-1/4 left-1/4 w-[300px] h-[300px] bg-amber-100/30 rounded-full blur-3xl -z-10 pointer-events-none mix-blend-multiply"></div>
            
            {/* Golden Ring Graphic (CSS Border) */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] border border-amber-900/5 rounded-full -z-10 pointer-events-none"></div>
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] border border-stone-900/5 rounded-full -z-10 pointer-events-none"></div>

            {/* Hero Content */}
            <div className="text-center space-y-8 max-w-4xl relative z-10">
              <div className="inline-flex items-center rounded-full border border-stone-200 bg-white/50 backdrop-blur-sm px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-stone-500 mb-4 shadow-sm">
                Next Generation FNOL
              </div>
              
              <h1 className="text-6xl md:text-8xl font-serif text-stone-900 tracking-tight leading-[0.9]">
                Claims, <br/>
                <span className="italic text-stone-500">Reimagined.</span>
              </h1>
              
              <p className="text-xl md:text-2xl text-stone-600 max-w-2xl mx-auto font-light leading-relaxed">
                An intelligent insurance platform that sees, listens, and understands. 
                Powered by Gemini 3 Pro.
              </p>

              <div className="pt-8 flex flex-col items-center">
                 <span className="text-xs font-bold text-stone-400 uppercase tracking-widest mb-4">Discover Your Portal</span>
                 <div className="h-10 w-[1px] bg-stone-300 mb-2"></div>
              </div>
            </div>

            {/* Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-5xl px-4 relative z-10">
              {/* Customer Card */}
              <div 
                onClick={() => setView('customer')}
                className="group relative bg-white p-10 rounded-3xl shadow-xl shadow-stone-200/50 hover:shadow-2xl hover:shadow-violet-900/5 hover:-translate-y-1 transition-all duration-500 cursor-pointer border border-stone-100 overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-8 opacity-5 font-serif text-9xl text-violet-900 select-none">C</div>
                <div className="relative z-10">
                  <div className="w-12 h-12 bg-violet-50 text-violet-900 rounded-full flex items-center justify-center mb-8 border border-violet-100 group-hover:bg-stone-900 group-hover:text-white transition-colors duration-300">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                  </div>
                  <h3 className="text-3xl font-serif font-medium mb-3 text-stone-900">Policy Holder</h3>
                  <p className="text-stone-500 leading-relaxed mb-8 font-light">
                    File claims with natural voice narration. Instant AI damage analysis and real-time coverage verification.
                  </p>
                  <span className="inline-flex items-center text-sm font-semibold text-stone-900 group-hover:text-violet-700 transition-colors border-b border-stone-200 group-hover:border-violet-700 pb-0.5">
                    Access Portal <span className="ml-2 group-hover:translate-x-1 transition-transform">→</span>
                  </span>
                </div>
              </div>

              {/* Company Card */}
              <div 
                onClick={() => setView('company')}
                className="group relative bg-white p-10 rounded-3xl shadow-xl shadow-stone-200/50 hover:shadow-2xl hover:shadow-amber-900/5 hover:-translate-y-1 transition-all duration-500 cursor-pointer border border-stone-100 overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-8 opacity-5 font-serif text-9xl text-amber-900 select-none">B</div>
                <div className="relative z-10">
                  <div className="w-12 h-12 bg-amber-50 text-amber-900 rounded-full flex items-center justify-center mb-8 border border-amber-100 group-hover:bg-stone-900 group-hover:text-white transition-colors duration-300">
                     <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                  </div>
                  <h3 className="text-3xl font-serif font-medium mb-3 text-stone-900">Enterprise</h3>
                  <p className="text-stone-500 leading-relaxed mb-8 font-light">
                    Workflow management for Adjusters and Investigators. Automated fraud detection and payout orchestration.
                  </p>
                  <span className="inline-flex items-center text-sm font-semibold text-stone-900 group-hover:text-amber-700 transition-colors border-b border-stone-200 group-hover:border-amber-700 pb-0.5">
                    Enter Workspace <span className="ml-2 group-hover:translate-x-1 transition-transform">→</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {view === 'customer' && <CustomerDashboard />}
        {view === 'company' && <CompanyPortal />}

      </main>
    </div>
  );
};

export default App;