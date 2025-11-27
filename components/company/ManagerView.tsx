
import React, { useState, useEffect } from 'react';
import { Employee, Claim, ClaimStatus } from '../../types';
import { api } from '../../services/backend';
import { Button } from '../ui/Button';
import { CompanyClaimDetail } from './CompanyClaimDetail';
import { CalendarWidget } from './CalendarWidget';

interface ManagerViewProps {
  currentUser: Employee;
}

export const ManagerView: React.FC<ManagerViewProps> = ({ currentUser }) => {
  const [team, setTeam] = useState<Employee[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [selectedClaim, setSelectedClaim] = useState<Claim | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showCalendar, setShowCalendar] = useState(false);

  // Load data
  const refreshData = async () => {
    setIsLoading(true);
    const [teamData, claimsData] = await Promise.all([
      api.getTeamMembers(currentUser.id),
      api.getClaims()
    ]);
    setTeam(teamData);
    setClaims(claimsData);
    setIsLoading(false);
  };

  useEffect(() => {
    refreshData();
  }, []);

  const handleReassign = async (claimId: string, employeeId: string, role: any) => {
    await api.reassignClaim(claimId, role, employeeId);
    refreshData();
    if (selectedClaim) {
        // Update local selected claim if open
        const updated = await api.getClaimById(claimId);
        if (updated) setSelectedClaim(updated);
    }
  };

  if (selectedClaim) {
    return (
      <CompanyClaimDetail 
        claim={selectedClaim} 
        currentUser={currentUser} 
        onBack={() => setSelectedClaim(null)}
        onUpdate={() => { refreshData(); setSelectedClaim(null); }}
        allEmployees={[currentUser, ...team]}
      />
    );
  }

  // Calculate Stats
  const getActiveLoad = (empId: string) => {
    return claims.filter(c => 
      c.status !== ClaimStatus.CLOSED && 
      (c.assignments.adjusterId === empId || c.assignments.appraiserId === empId || c.assignments.investigatorId === empId)
    ).length;
  };

  const getSettledMonth = (empId: string) => {
    // Mock calculation
    return Math.floor(Math.random() * 15) + 5; 
  };

  return (
    <div className="space-y-8 animate-fade-in">
      
      {/* Header Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-xs font-bold text-slate-400 uppercase">Team Load</span>
          <p className="text-3xl font-bold text-slate-900 mt-2">{claims.filter(c => c.status !== ClaimStatus.CLOSED).length}</p>
          <p className="text-sm text-slate-500">Active Cases</p>
        </div>
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
           <span className="text-xs font-bold text-slate-400 uppercase">Pending Review</span>
           <p className="text-3xl font-bold text-amber-600 mt-2">{claims.filter(c => c.status === ClaimStatus.IN_REVIEW).length}</p>
           <p className="text-sm text-slate-500">Requires Oversight</p>
        </div>
         <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
           <span className="text-xs font-bold text-slate-400 uppercase">Fraud Alerts</span>
           <p className="text-3xl font-bold text-red-600 mt-2">{claims.filter(c => c.isFlaggedForFraud).length}</p>
           <p className="text-sm text-slate-500">Investigation Needed</p>
        </div>
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
           <span className="text-xs font-bold text-slate-400 uppercase">Monthly Closure</span>
           <p className="text-3xl font-bold text-emerald-600 mt-2">84%</p>
           <p className="text-sm text-slate-500">Efficiency Rate</p>
        </div>
      </div>

      <div className="flex justify-end">
         <Button variant="secondary" onClick={() => setShowCalendar(!showCalendar)}>
           {showCalendar ? 'Hide Team Calendar' : 'Show Team Calendar'}
         </Button>
      </div>

      {showCalendar && (
         <div className="h-[500px]">
            <CalendarWidget currentUser={currentUser} compact={false} />
         </div>
      )}

      {/* Team Overview */}
      <div>
        <h3 className="text-lg font-bold text-slate-800 mb-4">Team Workload & Availability</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {team.map(emp => {
            const load = getActiveLoad(emp.id);
            const isOverloaded = load > 5;
            return (
              <div key={emp.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                <div className="flex items-center gap-3 mb-4">
                  <div className="text-3xl">{emp.avatar}</div>
                  <div>
                    <h4 className="font-bold text-slate-900">{emp.name}</h4>
                    <p className="text-xs text-slate-500">{emp.role}</p>
                  </div>
                </div>
                
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-500">Active Cases</span>
                      <span className={`font-bold ${isOverloaded ? 'text-red-600' : 'text-slate-700'}`}>{load} / 8</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${isOverloaded ? 'bg-red-500' : 'bg-blue-500'}`} 
                        style={{width: `${(load/8)*100}%`}}
                      ></div>
                    </div>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                    <span className="text-xs text-slate-400">Settled (30d)</span>
                    <span className="text-sm font-bold text-emerald-600">{getSettledMonth(emp.id)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Claims List Management */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <h3 className="font-bold text-slate-800">All Department Cases</h3>
          <div className="flex gap-2">
             <input type="text" placeholder="Search policy..." className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg" />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
              <tr>
                <th className="px-6 py-3">Claim ID</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Severity</th>
                <th className="px-6 py-3">Assigned To</th>
                <th className="px-6 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {claims.map(claim => (
                <tr key={claim.id} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4">
                    <span className="font-bold text-slate-900 block">{claim.id}</span>
                    <span className="text-xs text-slate-500">{claim.type} • {new Date(claim.createdAt).toLocaleDateString()}</span>
                  </td>
                  <td className="px-6 py-4">
                     <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${
                        claim.status === ClaimStatus.APPROVED ? 'bg-emerald-100 text-emerald-700' :
                        claim.status === ClaimStatus.IN_REVIEW ? 'bg-purple-100 text-purple-700' :
                        'bg-blue-50 text-blue-700'
                     }`}>
                       {claim.status}
                     </span>
                     {claim.isFlaggedForFraud && <span className="ml-2 text-xs bg-red-100 text-red-700 font-bold px-2 py-0.5 rounded">FRAUD RISK</span>}
                  </td>
                  <td className="px-6 py-4">
                     <span className="text-slate-700">{claim.photos?.[0]?.analysis?.severity || 'Pending Assessment'}</span>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex -space-x-2">
                      {claim.assignments.adjusterId && (
                         <div className="w-8 h-8 rounded-full bg-blue-100 border-2 border-white flex items-center justify-center text-sm" title="Adjuster">
                           {team.find(e => e.id === claim.assignments.adjusterId)?.avatar || '👤'}
                         </div>
                      )}
                      {claim.assignments.appraiserId && (
                         <div className="w-8 h-8 rounded-full bg-orange-100 border-2 border-white flex items-center justify-center text-sm" title="Appraiser">
                           {team.find(e => e.id === claim.assignments.appraiserId)?.avatar || '👤'}
                         </div>
                      )}
                      {claim.assignments.investigatorId && (
                         <div className="w-8 h-8 rounded-full bg-red-100 border-2 border-white flex items-center justify-center text-sm" title="Investigator">
                           {team.find(e => e.id === claim.assignments.investigatorId)?.avatar || '👤'}
                         </div>
                      )}
                      {!claim.assignments.adjusterId && <span className="text-xs text-slate-400 self-center pl-2">Unassigned</span>}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end gap-2">
                      <select 
                        className="text-xs border border-slate-300 rounded px-2 py-1 bg-white"
                        onChange={(e) => handleReassign(claim.id, e.target.value, 'Adjuster')}
                        defaultValue=""
                      >
                         <option value="" disabled>Reassign Adj...</option>
                         {team.filter(t => t.role === 'Adjuster').map(t => (
                           <option key={t.id} value={t.id}>{t.name}</option>
                         ))}
                      </select>
                      <Button variant="ghost" onClick={() => setSelectedClaim(claim)} className="text-blue-600 hover:text-blue-800">
                        View Case
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
