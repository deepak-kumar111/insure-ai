
import React, { useState, useEffect } from 'react';
import { Employee, Claim, ClaimStatus } from '../../types';
import { api } from '../../services/backend';
import { CompanyClaimDetail } from './CompanyClaimDetail';
import { Button } from '../ui/Button';
import { CalendarWidget } from './CalendarWidget';

interface StaffViewProps {
  currentUser: Employee;
}

export const StaffView: React.FC<StaffViewProps> = ({ currentUser }) => {
  const [myClaims, setMyClaims] = useState<Claim[]>([]);
  const [manager, setManager] = useState<Employee | undefined>(undefined);
  const [selectedClaim, setSelectedClaim] = useState<Claim | null>(null);
  const [allEmployees, setAllEmployees] = useState<Employee[]>([]);
  const [showCalendar, setShowCalendar] = useState(false);

  const loadData = async () => {
    const claims = await api.getClaims();
    const emps = await api.getEmployees();
    setAllEmployees(emps);
    
    // Filter claims assigned to me
    const mine = claims.filter(c => 
      c.assignments.adjusterId === currentUser.id ||
      c.assignments.appraiserId === currentUser.id ||
      c.assignments.investigatorId === currentUser.id
    );
    setMyClaims(mine);

    if (currentUser.managerId) {
       setManager(emps.find(e => e.id === currentUser.managerId));
    }
  };

  useEffect(() => {
    loadData();
  }, [currentUser]);

  if (selectedClaim) {
    return (
      <CompanyClaimDetail 
        claim={selectedClaim} 
        currentUser={currentUser}
        onBack={() => setSelectedClaim(null)}
        onUpdate={() => { loadData(); setSelectedClaim(null); }}
        allEmployees={allEmployees}
      />
    );
  }

  const pendingCount = myClaims.filter(c => c.status !== ClaimStatus.CLOSED && c.status !== ClaimStatus.APPROVED).length;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 animate-fade-in">
      
      {/* Sidebar: Profile & Manager */}
      <div className="space-y-6">
         <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 text-center">
            <div className="w-24 h-24 bg-slate-50 rounded-full mx-auto mb-4 flex items-center justify-center text-4xl shadow-inner">
               {currentUser.avatar}
            </div>
            <h2 className="font-bold text-xl text-slate-900">{currentUser.name}</h2>
            <p className="text-slate-500 mb-6">{currentUser.role}</p>
            
            <div className="grid grid-cols-2 gap-4 text-center border-t border-slate-100 pt-4">
              <div>
                <span className="block text-2xl font-bold text-slate-900">{pendingCount}</span>
                <span className="text-xs text-slate-400 uppercase">Active</span>
              </div>
              <div>
                <span className="block text-2xl font-bold text-emerald-600">12</span>
                <span className="text-xs text-slate-400 uppercase">Settled</span>
              </div>
            </div>
         </div>

         {manager && (
           <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
             <h3 className="text-xs font-bold text-slate-400 uppercase mb-4">Reports To</h3>
             <div className="flex items-center gap-3">
               <div className="w-10 h-10 bg-purple-50 rounded-full flex items-center justify-center text-xl">
                 {manager.avatar}
               </div>
               <div>
                 <p className="font-bold text-sm text-slate-900">{manager.name}</p>
                 <p className="text-xs text-slate-500">Claims Manager</p>
               </div>
             </div>
           </div>
         )}
      </div>

      {/* Main Workspace */}
      <div className="lg:col-span-3 space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-bold text-slate-900">{showCalendar ? 'My Calendar' : 'My Workspace'}</h2>
          <div className="flex gap-2">
             <Button 
               variant={showCalendar ? "primary" : "secondary"} 
               className="text-sm"
               onClick={() => setShowCalendar(!showCalendar)}
             >
               {showCalendar ? 'View Task List' : 'View Calendar'}
             </Button>
          </div>
        </div>

        {showCalendar ? (
          <div className="h-[600px]">
            <CalendarWidget currentUser={currentUser} compact={false} />
          </div>
        ) : (
          <>
          {myClaims.length === 0 ? (
             <div className="bg-white p-12 rounded-2xl border border-dashed border-slate-300 text-center">
                <p className="text-slate-500">No cases currently assigned to you.</p>
             </div>
          ) : (
            <div className="grid gap-4">
              {myClaims.map(claim => (
                <div 
                  key={claim.id}
                  onClick={() => setSelectedClaim(claim)}
                  className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:shadow-lg hover:border-blue-300 transition-all cursor-pointer group"
                >
                  <div className="flex flex-col md:flex-row justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-3 mb-2">
                         <span className={`px-2 py-0.5 rounded text-xs font-bold uppercase ${
                            claim.status === ClaimStatus.ACTION_REQUIRED ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'
                         }`}>
                           {claim.status}
                         </span>
                         {claim.isFlaggedForFraud && <span className="bg-red-100 text-red-700 text-xs font-bold px-2 py-0.5 rounded">DETECTED FRAUD</span>}
                         <span className="text-sm font-bold text-slate-900">{claim.id}</span>
                      </div>
                      <h3 className="font-bold text-lg text-slate-800 mb-1 group-hover:text-blue-600 transition-colors">
                        {claim.type} • {claim.vehicleNumber}
                      </h3>
                      <p className="text-sm text-slate-500 line-clamp-1">{claim.description}</p>
                    </div>
                    
                    <div className="flex flex-col items-end justify-center min-w-[150px]">
                       {/* Role specific status checks */}
                       {currentUser.role === 'Appraiser' && !claim.estimatedCost && (
                          <span className="text-xs font-bold text-orange-600 bg-orange-50 px-2 py-1 rounded mb-2">Pending Estimate</span>
                       )}
                       {currentUser.role === 'Investigator' && claim.isFlaggedForFraud && (
                          <span className="text-xs font-bold text-red-600 bg-red-50 px-2 py-1 rounded mb-2">Review Evidence</span>
                       )}
                       <div className="text-xs text-slate-400">
                         Updated {new Date(claim.createdAt).toLocaleDateString()}
                       </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          </>
        )}
      </div>
    </div>
  );
};
