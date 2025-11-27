
import React, { useState } from 'react';
import { Claim, Employee, ClaimStatus, CompanyRole } from '../../types';
import { Button } from '../ui/Button';
import { api } from '../../services/backend';
import { CalendarWidget } from './CalendarWidget';
import { generateInvestigationReport } from '../../services/gemini';

interface CompanyClaimDetailProps {
  claim: Claim;
  currentUser: Employee;
  allEmployees: Employee[];
  onBack: () => void;
  onUpdate: () => void;
}

export const CompanyClaimDetail: React.FC<CompanyClaimDetailProps> = ({ 
  claim, currentUser, allEmployees, onBack, onUpdate 
}) => {
  const [commentText, setCommentText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [investigationReport, setInvestigationReport] = useState<string | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);

  const getAssignee = (role: CompanyRole) => {
    let id: string | undefined;
    if (role === 'Adjuster') id = claim.assignments.adjusterId;
    if (role === 'Appraiser') id = claim.assignments.appraiserId;
    if (role === 'Investigator') id = claim.assignments.investigatorId;
    const emp = allEmployees.find(e => e.id === id);
    return emp ? emp.name : 'Unassigned';
  };

  const handleStatusChange = async (newStatus: ClaimStatus) => {
    setIsProcessing(true);
    // Add system comment for status change
    await api.updateClaim({
      ...claim,
      status: newStatus,
      comments: [...claim.comments, {
        author: 'System', role: 'System' as any,
        text: `Status changed to ${newStatus} by ${currentUser.name}`,
        date: new Date().toISOString()
      }]
    });
    onUpdate();
    setIsProcessing(false);
  };

  const handleAddComment = async () => {
    if (!commentText.trim()) return;
    await api.updateClaim({
      ...claim,
      comments: [...claim.comments, {
        author: currentUser.name,
        role: currentUser.role,
        text: commentText,
        date: new Date().toISOString()
      }]
    });
    setCommentText('');
    onUpdate();
  };

  const handleShareWithPartners = async () => {
     if(confirm("Share claim details (Vehicle No, Photos) with authorized repair partners to request quotes?")) {
         await api.updateClaim({
            ...claim,
            comments: [...claim.comments, {
               author: 'System', role: 'System' as any,
               text: 'Request for quotes sent to 3 partner workshops.',
               date: new Date().toISOString()
            }]
         });
         onUpdate();
     }
  };

  const handleShareWithTeam = async () => {
    const note = prompt("Add a note for your team members:");
    if (note) {
      await api.updateClaim({
        ...claim,
        comments: [...claim.comments, {
          author: currentUser.name,
          role: currentUser.role,
          text: `📢 SHARED WITH TEAM: ${note}`,
          date: new Date().toISOString()
        }]
      });
      onUpdate();
    }
  };

  const handleReassign = async (role: CompanyRole, employeeId: string) => {
    if (!employeeId) return;
    await api.reassignClaim(claim.id, role, employeeId);
    onUpdate();
  };

  return (
    <div className="flex flex-col animate-fade-in bg-white rounded-2xl shadow-xl border border-slate-200 min-h-[calc(100vh-6rem)]">
      {/* Sticky Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row justify-between items-center sticky top-0 z-30 shadow-sm gap-4">
        <div className="flex items-center gap-4 w-full sm:w-auto">
           <button onClick={onBack} className="text-slate-400 hover:text-slate-700 flex items-center text-sm font-semibold">← Back</button>
           <div><h1 className="text-xl font-bold text-slate-900">{claim.id} <span className="text-slate-400 font-normal">/ {claim.policyNumber}</span></h1></div>
           {claim.isFlaggedForFraud && <span className="bg-red-600 text-white text-xs font-bold px-3 py-1 rounded-full animate-pulse">⚠️ FRAUD RISK</span>}
        </div>
        
        <div className="flex gap-2 w-full sm:w-auto justify-end">
           <Button variant="secondary" onClick={handleShareWithTeam}>Share with Team</Button>
           <Button variant="secondary" onClick={handleShareWithPartners}>Share with Partners</Button>
           
           {/* ROLE BASED BUTTONS */}
           {currentUser.role === 'Manager' ? (
             <>
               <Button variant="danger" onClick={() => handleStatusChange(ClaimStatus.DENIED)}>Deny</Button>
               <Button onClick={() => handleStatusChange(ClaimStatus.APPROVED)}>Approve Payment</Button>
             </>
           ) : (
             <Button onClick={() => handleStatusChange(ClaimStatus.IN_REVIEW)}>Submit to Manager</Button>
           )}
        </div>
      </div>

      {/* Main Scrollable Content */}
      <div className="p-6 md:p-8 space-y-10">
        
        {/* SECTION 1: Evidence & Info */}
        <section>
          <h3 className="text-lg font-bold text-slate-900 border-b border-slate-200 pb-3 mb-6">Evidence & Incident Details</h3>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
             {/* Left: Info Card */}
             <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
                <div>
                   <h4 className="font-bold text-slate-900 mb-2 text-sm uppercase tracking-wide">Incident Description</h4>
                   <p className="text-sm text-slate-600 leading-relaxed bg-white p-3 rounded border border-slate-200">{claim.description}</p>
                </div>
                
                <div className="grid grid-cols-2 gap-4 pt-2">
                   <div>
                      <span className="text-slate-500 text-xs uppercase font-bold block mb-1">Vehicle</span>
                      <span className="font-bold text-slate-800">{claim.vehicleNumber}</span>
                   </div>
                   <div>
                      <span className="text-slate-500 text-xs uppercase font-bold block mb-1">Incident Date</span>
                      <span className="font-bold text-slate-800">{new Date(claim.incidentDate).toLocaleDateString()}</span>
                   </div>
                   <div className="col-span-2">
                      <span className="text-slate-500 text-xs uppercase font-bold block mb-1">Police Report Status</span>
                      <div className={`inline-block px-3 py-1 rounded text-xs font-bold ${claim.policeReportFiled ? 'bg-blue-100 text-blue-700' : 'bg-slate-200 text-slate-600'}`}>
                         {claim.policeReportFiled ? '✓ Police Report Filed' : 'No Police Report'}
                      </div>
                   </div>
                </div>
             </div>

             {/* Right: Media Gallery */}
             <div className="space-y-4">
                <h4 className="font-bold text-slate-700 text-sm mb-2">Attached Media ({claim.photos.length})</h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                   {claim.photos.map((p, i) => (
                     <div key={i} className="group relative bg-white p-1 rounded border shadow-sm hover:shadow-md transition-all">
                        <img src={p.url} className="w-full h-32 object-cover rounded" alt="evidence" />
                        {p.analysis?.breakdown && (
                           <div className="absolute bottom-1 left-1 right-1 bg-black/70 text-white text-[10px] p-1 rounded truncate text-center backdrop-blur-sm">
                             Est: ₹{p.analysis.breakdown.total.toLocaleString()}
                           </div>
                        )}
                     </div>
                   ))}
                </div>
             </div>
          </div>
        </section>

        {/* SECTION 2: Management Console */}
        <section>
          <h3 className="text-lg font-bold text-slate-900 border-b border-slate-200 pb-3 mb-6">Management Console & Financials</h3>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
             
             {/* Financials (2/3) */}
             <div className="lg:col-span-2 space-y-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
                   <h4 className="font-bold text-slate-800 text-sm mb-4 flex justify-between items-center">
                      Financial Estimate Summary
                      {claim.isEstimateVerified ? 
                         <span className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded text-xs font-bold">✓ Verified</span> : 
                         <span className="bg-amber-100 text-amber-700 px-2 py-1 rounded text-xs font-bold">⚠ Unverified</span>
                      }
                   </h4>
                   
                   {claim.costBreakdown ? (
                      <div className="space-y-6">
                         <div className="grid grid-cols-3 gap-4 text-center">
                            <div className="p-4 bg-slate-50 rounded-lg border border-slate-100">
                               <span className="block text-slate-500 text-xs uppercase mb-1">Parts Cost</span>
                               <span className="font-bold text-lg text-slate-800">₹{claim.costBreakdown.parts.toLocaleString()}</span>
                            </div>
                            <div className="p-4 bg-slate-50 rounded-lg border border-slate-100">
                               <span className="block text-slate-500 text-xs uppercase mb-1">Labor Cost</span>
                               <span className="font-bold text-lg text-slate-800">₹{claim.costBreakdown.labor.toLocaleString()}</span>
                            </div>
                            <div className="p-4 bg-blue-50 rounded-lg border border-blue-100">
                               <span className="block text-blue-600 text-xs uppercase mb-1">Total Estimate</span>
                               <span className="font-bold text-lg text-blue-800">₹{claim.costBreakdown.total.toLocaleString()}</span>
                            </div>
                         </div>
                         
                         {/* Insurance Payout Logic */}
                         <div className="bg-emerald-50 rounded-lg p-4 border border-emerald-100 flex justify-between items-center">
                            <div>
                               <span className="text-emerald-800 font-bold text-sm block">Final Payable Amount</span>
                               <span className="text-emerald-600 text-xs">After deductibles & depreciation (if applicable)</span>
                            </div>
                            <span className="font-bold text-2xl text-emerald-700">
                              ₹{Math.max(0, claim.costBreakdown.total - (claim.policyNumber === 'POL-123456' ? 1000 : 2000) - (claim.policyNumber === 'POL-123456' ? 0 : claim.costBreakdown.parts * 0.5)).toLocaleString('en-IN')}
                            </span>
                         </div>
                      </div>
                   ) : (
                      <div className="text-center text-slate-500 py-8 bg-slate-50 rounded-lg border-2 border-dashed border-slate-200">
                         No financial estimate generated yet. Waiting for AI analysis.
                      </div>
                   )}
                </div>

                {/* Bank Details */}
                {(claim.bankDetails?.accountNumber) && (
                  <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
                     <h4 className="font-bold text-slate-800 text-sm mb-4">Customer Beneficiary Details</h4>
                     <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 text-sm">
                        <div>
                           <span className="text-slate-500 block text-xs uppercase mb-1">Bank Name</span>
                           <span className="font-bold text-slate-900">{claim.bankDetails.bankName}</span>
                        </div>
                        <div>
                           <span className="text-slate-500 block text-xs uppercase mb-1">Account No</span>
                           <span className="font-bold text-slate-900 font-mono tracking-wide">{claim.bankDetails.accountNumber}</span>
                        </div>
                        <div>
                           <span className="text-slate-500 block text-xs uppercase mb-1">IFSC Code</span>
                           <span className="font-bold text-slate-900">{claim.bankDetails.ifsc}</span>
                        </div>
                        <div>
                           <span className="text-slate-500 block text-xs uppercase mb-1">Account Holder</span>
                           <span className="font-bold text-slate-900">{claim.bankDetails.holderName}</span>
                        </div>
                     </div>
                  </div>
                )}
             </div>

             {/* Right: Tools & Assignments (1/3) */}
             <div className="space-y-6">
                {/* AI Tools */}
                <div className="bg-slate-900 rounded-xl p-6 text-white shadow-lg">
                    <h4 className="font-bold text-sm mb-3 flex items-center gap-2">
                       ✨ AI Investigator
                       <span className="text-[10px] bg-indigo-600 px-2 py-0.5 rounded text-indigo-100">Gemini 3 Pro</span>
                    </h4>
                    <p className="text-slate-400 text-xs mb-4">Generate a comprehensive fraud analysis report based on claim data.</p>
                    <Button 
                       onClick={async () => { setIsGeneratingReport(true); setInvestigationReport(await generateInvestigationReport(claim)); setIsGeneratingReport(false); }} 
                       isLoading={isGeneratingReport} 
                       className="w-full bg-indigo-600 hover:bg-indigo-500 text-xs border-none"
                    >
                       Generate Investigation Report
                    </Button>
                    {investigationReport && (
                       <div className="mt-4 p-3 bg-slate-800 rounded text-xs max-h-60 overflow-y-auto font-mono leading-relaxed border border-slate-700 custom-scrollbar">
                          {investigationReport}
                       </div>
                    )}
                </div>

                {/* Assignments */}
                <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
                   <h4 className="font-bold text-slate-800 text-sm mb-4">Case Team Assignments</h4>
                   <div className="space-y-3">
                       <div className="flex justify-between items-center text-sm p-3 bg-slate-50 rounded border border-slate-100">
                           <span className="text-slate-500 text-xs uppercase font-bold">Primary Adjuster</span>
                           <span className="font-bold text-slate-900">{getAssignee('Adjuster')}</span>
                       </div>
                       
                       {/* Appraiser Assignment - Editable by Manager */}
                       <div className="flex flex-col gap-1 text-sm p-3 bg-slate-50 rounded border border-slate-100">
                           <div className="flex justify-between items-center">
                              <span className="text-slate-500 text-xs uppercase font-bold">Field Appraiser</span>
                              {currentUser.role !== 'Manager' && <span className="font-bold text-slate-900">{getAssignee('Appraiser')}</span>}
                           </div>
                           {currentUser.role === 'Manager' && (
                              <select 
                                className="w-full mt-1 p-1 text-xs border border-slate-300 rounded bg-white"
                                value={claim.assignments.appraiserId || ''}
                                onChange={(e) => handleReassign('Appraiser', e.target.value)}
                              >
                                <option value="">Select Appraiser...</option>
                                {allEmployees.filter(e => e.role === 'Appraiser').map(e => (
                                  <option key={e.id} value={e.id}>{e.name}</option>
                                ))}
                              </select>
                           )}
                       </div>

                       {/* Investigator Assignment - Editable by Manager */}
                       <div className="flex flex-col gap-1 text-sm p-3 bg-slate-50 rounded border border-slate-100">
                           <div className="flex justify-between items-center">
                               <span className="text-slate-500 text-xs uppercase font-bold">Investigator</span>
                               {currentUser.role !== 'Manager' && <span className="font-bold text-slate-900">{getAssignee('Investigator')}</span>}
                           </div>
                           {currentUser.role === 'Manager' && (
                              <select 
                                className="w-full mt-1 p-1 text-xs border border-slate-300 rounded bg-white"
                                value={claim.assignments.investigatorId || ''}
                                onChange={(e) => handleReassign('Investigator', e.target.value)}
                              >
                                <option value="">Select Investigator...</option>
                                {allEmployees.filter(e => e.role === 'Investigator').map(e => (
                                  <option key={e.id} value={e.id}>{e.name}</option>
                                ))}
                              </select>
                           )}
                       </div>
                   </div>
                </div>
             </div>
          </div>
        </section>

        {/* SECTION 3: Activity Stream */}
        <section>
           <h3 className="text-lg font-bold text-slate-900 border-b border-slate-200 pb-3 mb-6">Activity Stream & Internal Chat</h3>
           <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[600px]">
              <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50">
                 {claim.comments.length === 0 && <p className="text-center text-slate-400 italic">No activity recorded yet.</p>}
                 {claim.comments.map((c, i) => (
                   <div key={i} className={`flex ${c.author === currentUser.name ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] p-4 rounded-xl text-sm shadow-sm ${
                         c.author === currentUser.name ? 'bg-blue-600 text-white rounded-tr-none' : 
                         c.author === 'System' ? 'bg-slate-200 text-slate-600 w-full text-center italic text-xs py-2 shadow-none' :
                         'bg-white border border-slate-200 text-slate-800 rounded-tl-none'
                      }`}>
                         {c.author !== 'System' && (
                            <div className="flex justify-between items-center mb-1 gap-4 border-b border-white/10 pb-1">
                               <span className={`font-bold text-xs ${c.author === currentUser.name ? 'text-blue-100' : 'text-slate-900'}`}>{c.author}</span>
                               <div className="flex items-center gap-2">
                                  {c.role && <span className={`text-[10px] uppercase font-bold px-1.5 py-0.5 rounded ${c.author === currentUser.name ? 'bg-blue-500 text-blue-100' : 'bg-slate-100 text-slate-500'}`}>{c.role}</span>}
                                  <span className={`text-[10px] ${c.author === currentUser.name ? 'text-blue-200' : 'text-slate-400'}`}>{new Date(c.date).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</span>
                               </div>
                            </div>
                         )}
                         <p className="leading-relaxed whitespace-pre-wrap">{c.text}</p>
                      </div>
                   </div>
                 ))}
              </div>
              
              <div className="p-4 bg-white border-t border-slate-200 flex gap-4 items-end">
                 <textarea 
                    className="flex-1 border border-slate-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 resize-none h-20" 
                    placeholder="Type an internal note or update..." 
                    value={commentText} 
                    onChange={e => setCommentText(e.target.value)} 
                    onKeyDown={e => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), handleAddComment())} 
                 />
                 <Button onClick={handleAddComment} className="h-12 px-6">Post</Button>
              </div>
           </div>
        </section>

      </div>
    </div>
  );
};
