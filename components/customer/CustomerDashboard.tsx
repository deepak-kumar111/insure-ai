import React, { useState, useEffect } from 'react';
import { Claim, ClaimStatus, ClaimType } from '../../types';
import { NewClaimForm } from './NewClaimForm';
import { ClaimDetail } from './ClaimDetail';
import { api } from '../../services/backend';

export const CustomerDashboard: React.FC = () => {
  const [view, setView] = useState<'list' | 'new' | 'detail'>('list');
  const [claims, setClaims] = useState<Claim[]>([]);
  const [selectedClaimId, setSelectedClaimId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadClaims();
  }, []);

  const loadClaims = async () => {
    setIsLoading(true);
    const data = await api.getClaims();
    setClaims(data);
    setIsLoading(false);
  };

  const handleNewClaimSubmit = (newClaim: Partial<Claim>) => {
    loadClaims();
    setView('list');
  };

  const handleClaimUpdate = async (updatedClaim: Claim) => {
    setClaims(claims.map(c => c.id === updatedClaim.id ? updatedClaim : c));
    try {
      await api.updateClaim(updatedClaim);
    } catch (e) {
      console.error("Failed to update claim in backend", e);
    }
  };

  const selectedClaim = claims.find(c => c.id === selectedClaimId);

  if (view === 'new') {
    return <NewClaimForm onSubmit={handleNewClaimSubmit} onCancel={() => setView('list')} />;
  }

  if (view === 'detail' && selectedClaim) {
    return (
      <ClaimDetail 
        claim={selectedClaim} 
        onUpdate={handleClaimUpdate} 
        onBack={() => { setView('list'); loadClaims(); }} 
      />
    );
  }

  const activeClaimsCount = claims.filter(c => c.status !== ClaimStatus.CLOSED).length;
  const lastClaimDate = claims.length > 0 ? new Date(claims[0].createdAt).toLocaleDateString() : 'N/A';

  return (
    <div className="space-y-8 animate-fade-in pb-12">
      {/* Welcome & Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 bg-[#1C1917] rounded-3xl p-10 text-[#FDFBF7] shadow-2xl relative overflow-hidden flex flex-col justify-between">
           <div className="absolute top-0 right-0 w-64 h-64 bg-violet-500/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
           <div className="relative z-10">
            <h1 className="text-4xl font-serif font-medium mb-4">Hello, John</h1>
            <p className="text-stone-400 max-w-md mb-8 font-light">Your insurance portfolio is active. Use AI to assist with any new incidents instantly.</p>
            <button 
              onClick={() => setView('new')}
              className="bg-[#FDFBF7] hover:bg-stone-200 text-stone-900 px-8 py-3 rounded-full font-semibold transition shadow-lg flex items-center w-fit"
            >
              <svg className="w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>
              File New Claim
            </button>
           </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-stone-100 flex flex-col justify-center h-full">
             <span className="text-stone-500 text-xs font-bold uppercase tracking-widest">Active Claims</span>
             <div className="flex items-end justify-between mt-4">
               <span className="text-5xl font-serif text-stone-900">{activeClaimsCount}</span>
               <span className={`text-sm font-medium px-3 py-1 rounded-full ${activeClaimsCount > 0 ? 'bg-amber-100 text-amber-800' : 'bg-stone-100 text-stone-500'}`}>
                 {activeClaimsCount > 0 ? 'In Progress' : 'All Settled'}
               </span>
             </div>
          </div>
        </div>
      </div>

      <div>
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-serif text-stone-900">Recent History</h2>
          <button className="text-sm text-stone-500 font-medium hover:text-stone-900 underline decoration-stone-300 underline-offset-4">View Archive</button>
        </div>
        
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 bg-white rounded-3xl border border-stone-100 shadow-sm">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-stone-900 mb-4"></div>
            <p className="text-stone-500 font-light">Retrieving records...</p>
          </div>
        ) : (
          <div className="grid gap-4">
            {claims.map((claim) => (
              <div 
                key={claim.id} 
                onClick={() => { setSelectedClaimId(claim.id); setView('detail'); }}
                className="group bg-white p-6 rounded-2xl shadow-sm border border-stone-100 hover:shadow-xl hover:shadow-stone-200/50 hover:border-stone-200 transition-all duration-300 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-6"
              >
                <div className="flex gap-6 items-center">
                  <div className={`w-16 h-16 rounded-2xl flex items-center justify-center text-2xl shadow-inner ${
                    claim.type === ClaimType.COLLISION ? 'bg-stone-50 text-stone-600' : 'bg-violet-50 text-violet-600'
                  }`}>
                    {claim.type === ClaimType.COLLISION ? '🚗' : claim.type === ClaimType.THEFT ? '🚔' : '📄'}
                  </div>
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="font-serif text-xl text-stone-900 group-hover:text-violet-900 transition-colors">{claim.id}</h3>
                      <span className="text-xs text-stone-500 font-mono px-2 py-0.5 bg-stone-50 rounded border border-stone-100">
                        {claim.vehicleNumber}
                      </span>
                    </div>
                    <p className="text-sm text-stone-500 flex items-center gap-2 font-light">
                       {new Date(claim.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
                       <span className="w-1 h-1 rounded-full bg-stone-300"></span>
                       {claim.type}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center justify-between sm:justify-end gap-6 w-full sm:w-auto border-t sm:border-t-0 pt-4 sm:pt-0 border-stone-100">
                   <div className="flex flex-col items-end">
                     <span className={`px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-widest ${
                        claim.status === ClaimStatus.APPROVED ? 'bg-emerald-50 text-emerald-800 border border-emerald-100' :
                        claim.status === ClaimStatus.ACTION_REQUIRED ? 'bg-amber-50 text-amber-800 border border-amber-100' :
                        'bg-stone-100 text-stone-600 border border-stone-200'
                     }`}>
                       {claim.status}
                     </span>
                   </div>
                   <div className="w-10 h-10 rounded-full bg-stone-50 flex items-center justify-center text-stone-400 group-hover:bg-stone-900 group-hover:text-white transition-all">
                     <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                       <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M9 5l7 7-7 7" />
                     </svg>
                   </div>
                </div>
              </div>
            ))}
            {claims.length === 0 && (
              <div className="text-center py-24 bg-white rounded-3xl border border-stone-100">
                <div className="text-5xl mb-6 opacity-20 grayscale">📂</div>
                <h3 className="text-xl font-serif text-stone-900 mb-2">No Claims Found</h3>
                <p className="text-stone-400 mb-8 font-light">Your history is currently empty.</p>
                <button onClick={() => setView('new')} className="text-stone-900 font-semibold border-b-2 border-stone-900 hover:text-violet-700 hover:border-violet-700 transition-colors">Start a new claim</button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};