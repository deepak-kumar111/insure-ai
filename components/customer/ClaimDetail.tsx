import React, { useState, useEffect } from 'react';
import { Claim, ClaimStatus, DamageAssessment, DocumentAnalysis, Policy, Employee } from '../../types';
import { Button } from '../ui/Button';
import { analyzeDamageImage, fileToGenerativePart, processDocumentOCR, findRepairShops } from '../../services/gemini';
import { api } from '../../services/backend';

interface ClaimDetailProps {
  claim: Claim;
  onUpdate: (updatedClaim: Claim) => void;
  onBack: () => void;
}

export const ClaimDetail: React.FC<ClaimDetailProps> = ({ claim, onUpdate, onBack }) => {
  const [isUploading, setIsUploading] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'financials' | 'evidence'>('overview');
  const [uploadType, setUploadType] = useState<'damage' | 'document'>('damage');
  
  // State
  const [showRepairShops, setShowRepairShops] = useState(false);
  const [repairShopsData, setRepairShopsData] = useState<{text: string, chunks: any[] | undefined} | null>(null);
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [showEscalationModal, setShowEscalationModal] = useState(false);
  const [escalationReason, setEscalationReason] = useState('');
  
  // Assignment State
  const [assignedAdjuster, setAssignedAdjuster] = useState<Employee | null>(null);
  
  // Bank Details State
  const [bankDetails, setBankDetails] = useState(claim.bankDetails || { accountNumber: '', ifsc: '', bankName: '', holderName: '' });
  const [isEditingBank, setIsEditingBank] = useState(false);

  useEffect(() => {
    api.getPolicyDetails(claim.policyNumber).then(setPolicy);
    
    // Fetch Assigned Employee Details
    if (claim.assignments.adjusterId) {
      api.getEmployees().then(employees => {
        const found = employees.find(e => e.id === claim.assignments.adjusterId);
        setAssignedAdjuster(found || null);
      });
    } else {
      setAssignedAdjuster(null);
    }
  }, [claim.policyNumber, claim.assignments.adjusterId]);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    
    try {
      const updatedClaim = { ...claim };
      let newCostFound = false;

      for (let i = 0; i < files.length; i++) {
         const file = files[i];
         const fileData = await fileToGenerativePart(file);
         const imageUrl = `data:${fileData.mimeType};base64,${fileData.data}`; 

         if (uploadType === 'damage') {
           const analysis = await analyzeDamageImage(fileData);
           updatedClaim.photos = [...updatedClaim.photos, { url: imageUrl, analysis }];
           updatedClaim.pendingTasks = updatedClaim.pendingTasks.filter(t => t !== 'Upload Damage Photos');
           
           if (analysis.breakdown && !updatedClaim.isEstimateVerified) {
               if (!updatedClaim.costBreakdown || analysis.breakdown.total > updatedClaim.costBreakdown.total) {
                   updatedClaim.costBreakdown = analysis.breakdown;
                   updatedClaim.estimatedCost = analysis.breakdown.total;
                   newCostFound = true;
               }
           }
         } else {
           const analysis = await processDocumentOCR(fileData);
           updatedClaim.documents = [...updatedClaim.documents, { url: imageUrl, analysis }];
           updatedClaim.pendingTasks = updatedClaim.pendingTasks.filter(t => t !== 'Upload Police Report');
         }
      }

      // Add System Log
      updatedClaim.comments = [
        ...updatedClaim.comments,
        {
          author: 'System',
          role: 'System' as any,
          text: `Uploaded ${files.length} new evidence file(s)${newCostFound ? ' & Updated Cost Estimate' : ''}.`,
          date: new Date().toISOString()
        }
      ];

      await api.updateClaim(updatedClaim);
      onUpdate(updatedClaim);

    } catch (error) {
      console.error("Upload failed", error);
      alert("Failed to process file.");
    } finally {
      setIsUploading(false);
      event.target.value = '';
    }
  };

  const handleFindShops = async () => {
    setShowRepairShops(true);
    if (!repairShopsData) {
      const data = await findRepairShops(claim.location || "current location");
      setRepairShopsData(data);
    }
  };

  const handleEscalate = async () => {
     if (!escalationReason) return;
     const updated = {
        ...claim,
        escalationStatus: 'Requested' as const,
        escalationReason: escalationReason,
        comments: [...claim.comments, {
           author: 'Policy Holder',
           text: `ESCALATION REQUEST: ${escalationReason}`,
           date: new Date().toISOString(),
           role: 'customer' as any
        }]
     };
     await api.updateClaim(updated);
     onUpdate(updated);
     setShowEscalationModal(false);
  };

  const saveBankDetails = async () => {
    const updated = { ...claim, bankDetails };
    await api.updateClaim(updated);
    onUpdate(updated);
    setIsEditingBank(false);
  };

  // --- COST LOGIC (INDIAN CONTEXT) ---
  const totalCost = claim.costBreakdown?.total || 0;
  const partsCost = claim.costBreakdown?.parts || 0;
  const deductible = policy?.deductible || 0;
  
  // Depreciation: 50% on parts if NOT Zero Dep policy
  const depreciation = policy?.type === 'Zero Depreciation' ? 0 : (partsCost * 0.5);
  const insurancePays = Math.max(0, totalCost - deductible - depreciation);
  const youPay = deductible + depreciation;

  const isVideo = (url: string) => url.startsWith('data:video');

  return (
    <div className="space-y-6 animate-fade-in relative">
      {/* Top Nav */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <button onClick={onBack} className="text-slate-500 hover:text-slate-900 font-medium flex items-center">← Back</button>
        <div className="flex gap-2 items-center">
            {claim.isEstimateVerified ? (
              <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-3 py-1 rounded-full border border-emerald-200">COSTS VERIFIED</span>
            ) : (
              <span className="bg-amber-100 text-amber-800 text-xs font-bold px-3 py-1 rounded-full border border-amber-200">UNVERIFIED ESTIMATE</span>
            )}
            <span className={`px-3 py-1 rounded-lg text-sm font-bold shadow-sm ${
            claim.status === ClaimStatus.APPROVED ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'
            }`}>{claim.status}</span>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Col */}
        <div className="space-y-6">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-100">
              <h2 className="font-bold text-slate-800">Summary</h2>
            </div>
            <div className="p-6 space-y-4 text-sm">
               <div className="flex justify-between"><span className="text-slate-500">Policy</span><span className="font-mono font-bold">{claim.policyNumber}</span></div>
               <div className="flex justify-between"><span className="text-slate-500">Date</span><span className="font-medium">{new Date(claim.incidentDate).toLocaleDateString()}</span></div>
               <div className="flex justify-between"><span className="text-slate-500">Vehicle</span><span className="font-medium">{claim.vehicleNumber}</span></div>
               <div className="pt-2 border-t text-xs text-slate-500">{claim.description}</div>
            </div>
          </div>
          
           {/* Case Status Timeline (Left) */}
           <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
             <h3 className="font-bold text-slate-800 mb-4">Tracking</h3>
             <div className="relative pl-4 border-l-2 border-slate-200 space-y-6">
                <div className="relative">
                   <div className="absolute -left-[21px] top-1 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white ring-1 ring-emerald-200"></div>
                   <p className="text-xs font-bold text-emerald-600 uppercase mb-0.5">Submitted</p>
                   <p className="text-xs text-slate-400">{new Date(claim.createdAt).toLocaleDateString()}</p>
                </div>
                
                {assignedAdjuster ? (
                   <div className="relative">
                      <div className="absolute -left-[21px] top-1 w-3 h-3 rounded-full bg-blue-500 border-2 border-white ring-1 ring-blue-200"></div>
                      <p className="text-xs font-bold text-blue-600 uppercase mb-0.5">Processing</p>
                      <p className="text-sm font-bold text-slate-800">{assignedAdjuster.name}</p>
                      <p className="text-xs text-slate-400">Adjuster assigned</p>
                   </div>
                ) : (
                   <div className="relative">
                      <div className="absolute -left-[21px] top-1 w-3 h-3 rounded-full bg-slate-300 border-2 border-white ring-1 ring-slate-200"></div>
                      <p className="text-xs font-bold text-slate-400 uppercase mb-0.5">Processing</p>
                      <p className="text-xs text-slate-400">Awaiting Assignment...</p>
                   </div>
                )}

                {claim.status === ClaimStatus.APPROVED && (
                  <div className="relative">
                      <div className="absolute -left-[21px] top-1 w-3 h-3 rounded-full bg-emerald-600 border-2 border-white ring-1 ring-emerald-300"></div>
                      <p className="text-xs font-bold text-emerald-700 uppercase mb-0.5">Approved</p>
                      <p className="text-xs text-slate-500">Payment initiated</p>
                   </div>
                )}
             </div>
          </div>
        </div>

        {/* Right Col */}
        <div className="lg:col-span-2 space-y-6">
           <div className="flex border-b border-slate-200 space-x-6">
            <button onClick={() => setActiveTab('overview')} className={`pb-3 text-sm font-bold border-b-2 transition-colors ${activeTab === 'overview' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400'}`}>Overview</button>
            <button onClick={() => setActiveTab('financials')} className={`pb-3 text-sm font-bold border-b-2 transition-colors ${activeTab === 'financials' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400'}`}>Financials</button>
            <button onClick={() => setActiveTab('evidence')} className={`pb-3 text-sm font-bold border-b-2 transition-colors ${activeTab === 'evidence' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-400'}`}>Evidence</button>
          </div>

          {activeTab === 'overview' && (
             <div className="space-y-6 animate-fade-in">
                {/* Incident & Assignment Overview Card */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
                   <h3 className="font-bold text-lg text-slate-900 mb-6">Incident Reference</h3>
                   
                   <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
                      <div>
                         <span className="block text-xs font-bold text-slate-400 uppercase mb-1">Incident Date</span>
                         <span className="text-slate-900 font-semibold">{new Date(claim.incidentDate).toLocaleDateString(undefined, {weekday: 'short', day: 'numeric', month: 'short', year: 'numeric'})}</span>
                      </div>
                      <div>
                         <span className="block text-xs font-bold text-slate-400 uppercase mb-1">Vehicle</span>
                         <span className="text-slate-900 font-semibold">{claim.vehicleNumber}</span>
                      </div>
                      <div>
                         <span className="block text-xs font-bold text-slate-400 uppercase mb-1">Type</span>
                         <span className="text-slate-900 font-semibold">{claim.type}</span>
                      </div>
                      <div>
                         <span className="block text-xs font-bold text-slate-400 uppercase mb-1">Location</span>
                         <span className="text-slate-900 font-semibold truncate" title={claim.location}>{claim.location.split(',')[0]}...</span>
                      </div>
                   </div>

                   {/* Financial Snapshot on Overview */}
                   {claim.costBreakdown && (
                      <div className="mb-8 bg-slate-50 rounded-xl p-4 border border-slate-200 flex items-center justify-between">
                         <div>
                            <span className="text-xs font-bold text-slate-400 uppercase">Estimated Total Cost</span>
                            <div className="text-xl font-bold text-slate-900">₹{totalCost.toLocaleString('en-IN')}</div>
                         </div>
                         <div>
                            <span className="text-xs font-bold text-slate-400 uppercase">Est. Insurance Payout</span>
                            <div className="text-xl font-bold text-emerald-600">₹{insurancePays.toLocaleString('en-IN')}</div>
                         </div>
                         <div className="text-right">
                             <Button variant="ghost" onClick={() => setActiveTab('financials')} className="text-blue-600 text-xs">View Details →</Button>
                         </div>
                      </div>
                   )}

                   <div className="border-t border-slate-100 pt-6">
                      <h4 className="font-bold text-sm text-slate-900 mb-4">Case Assignment & Team</h4>
                      {assignedAdjuster ? (
                        <div className="flex flex-col sm:flex-row gap-6 items-start">
                           <div className="flex items-center gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 flex-1">
                              <div className="w-12 h-12 rounded-full bg-white shadow-sm flex items-center justify-center text-2xl">
                                 {assignedAdjuster.avatar}
                              </div>
                              <div>
                                 <p className="font-bold text-slate-900">{assignedAdjuster.name}</p>
                                 <p className="text-xs text-slate-500">{assignedAdjuster.role} • ID: {assignedAdjuster.id}</p>
                              </div>
                           </div>
                           <div className="flex-1 space-y-2">
                              <div>
                                <span className="text-xs font-bold text-slate-400 uppercase">Assignment Logic</span>
                                <div className="mt-1 bg-blue-50 text-blue-700 text-xs px-3 py-2 rounded-lg font-medium border border-blue-100 inline-block">
                                   Why? "{claim.assignments.assignmentReason || 'Standard Routing'}"
                                </div>
                              </div>
                              <p className="text-xs text-slate-500 leading-relaxed">
                                 This case was automatically routed based on the incident type ({claim.type}) and severity assessment.
                              </p>
                           </div>
                        </div>
                      ) : (
                        <div className="bg-amber-50 text-amber-800 p-4 rounded-xl border border-amber-200 flex items-center gap-3">
                           <div className="animate-spin w-4 h-4 border-2 border-amber-600 border-t-transparent rounded-full"></div>
                           <span className="text-sm font-bold">Routing to appropriate team...</span>
                        </div>
                      )}
                   </div>
                </div>

                <div className="bg-slate-900 rounded-2xl p-6 text-white shadow-lg">
                   <div className="flex justify-between items-center mb-4">
                      <h3 className="font-bold flex items-center gap-2">🛠️ Find Repair Shops</h3>
                      {!showRepairShops && <button onClick={handleFindShops} className="bg-white text-slate-900 px-3 py-1.5 rounded-lg text-xs font-bold">Search Nearby</button>}
                   </div>
                   {showRepairShops && (
                      <div className="bg-slate-800 p-4 rounded-xl text-sm leading-relaxed">
                         {repairShopsData ? <div dangerouslySetInnerHTML={{ __html: repairShopsData.text }} /> : <span className="animate-pulse">Searching...</span>}
                      </div>
                   )}
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
                   <h3 className="font-bold text-slate-800 mb-4">Activity Log</h3>
                   <div className="space-y-4 max-h-60 overflow-y-auto pr-2">
                      {claim.comments.map((c, i) => (
                         <div key={i} className={`p-4 rounded-xl text-sm ${c.author === 'System' ? 'bg-slate-50 text-slate-500 italic border border-slate-200' : 'bg-blue-50 border border-blue-100'}`}>
                            {c.author !== 'System' && <p className="font-bold text-blue-800 text-xs mb-1">{c.author} ({c.role})</p>}
                            {c.author === 'System' && <p className="font-bold text-slate-600 text-xs mb-1">SYSTEM UPDATE</p>}
                            <p>{c.text}</p>
                            <span className="text-[10px] text-slate-400 mt-2 block">{new Date(c.date).toLocaleString()}</span>
                         </div>
                      ))}
                   </div>
                </div>
             </div>
          )}

          {activeTab === 'financials' && (
            <div className="space-y-6 animate-fade-in">
               <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
                  <h3 className="text-xl font-bold text-slate-900 mb-6">Estimated Repair Costs</h3>
                  
                  {claim.costBreakdown ? (
                     <div className="space-y-8">
                        {/* Breakdown Numbers */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                           <div><span className="block text-xs text-slate-400 uppercase">Parts</span><span className="font-bold text-slate-800">₹{claim.costBreakdown.parts.toLocaleString('en-IN')}</span></div>
                           <div>
                             <span className="block text-xs text-slate-400 uppercase">Labor</span>
                             <span className="font-bold text-slate-800">₹{claim.costBreakdown.labor.toLocaleString('en-IN')}</span>
                             {claim.costBreakdown.laborHours && <span className="block text-[10px] text-slate-400">{claim.costBreakdown.laborHours}hrs</span>}
                           </div>
                           <div><span className="block text-xs text-slate-400 uppercase">Paint</span><span className="font-bold text-slate-800">₹{claim.costBreakdown.paint.toLocaleString('en-IN')}</span></div>
                           <div><span className="block text-xs text-slate-400 uppercase">Total</span><span className="font-bold text-slate-900">₹{totalCost.toLocaleString('en-IN')}</span></div>
                        </div>

                        {/* DETAILED PART LIST TABLE (Restored) */}
                        {claim.costBreakdown.partList && claim.costBreakdown.partList.length > 0 && (
                          <div className="border border-slate-200 rounded-xl overflow-hidden">
                             <table className="w-full text-sm">
                               <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                                 <tr>
                                   <th className="px-4 py-2 text-left">Damaged Part</th>
                                   <th className="px-4 py-2 text-right">Est. Cost</th>
                                 </tr>
                               </thead>
                               <tbody className="divide-y divide-slate-100">
                                 {claim.costBreakdown.partList.map((part, i) => (
                                   <tr key={i} className="hover:bg-slate-50/50">
                                     <td className="px-4 py-2 text-slate-800">{part.name}</td>
                                     <td className="px-4 py-2 text-right font-mono text-slate-600">₹{part.cost.toLocaleString('en-IN')}</td>
                                   </tr>
                                 ))}
                               </tbody>
                             </table>
                          </div>
                        )}

                        {/* Payment Logic Card */}
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-6">
                           <h4 className="font-bold text-sm text-slate-800 mb-4 flex items-center gap-2">
                             Policy Coverage: {policy?.type}
                             {policy?.type === 'Zero Depreciation' ? <span className="bg-emerald-100 text-emerald-700 text-[10px] px-2 rounded">FULL COVER</span> : <span className="bg-slate-200 text-slate-600 text-[10px] px-2 rounded">STD COVER</span>}
                           </h4>
                           
                           <div className="space-y-2 text-sm">
                             <div className="flex justify-between">
                               <span className="text-slate-600">Total Estimate</span>
                               <span className="font-medium">₹{totalCost.toLocaleString('en-IN')}</span>
                             </div>
                             <div className="flex justify-between text-red-600">
                               <span>Less: Deductible (File Charge)</span>
                               <span>- ₹{deductible.toLocaleString('en-IN')}</span>
                             </div>
                             {depreciation > 0 && (
                               <div className="flex justify-between text-red-600">
                                 <span>Less: Depreciation (Parts 50%)</span>
                                 <span>- ₹{depreciation.toLocaleString('en-IN')}</span>
                               </div>
                             )}
                             <div className="border-t border-slate-300 my-2 pt-2 flex justify-between items-center">
                               <span className="text-emerald-700 font-bold text-lg">Insurance Pays</span>
                               <span className="text-emerald-700 font-bold text-lg">₹{insurancePays.toLocaleString('en-IN')}</span>
                             </div>
                             <div className="flex justify-between items-center text-xs text-slate-500">
                               <span>You Pay (Est.)</span>
                               <span>₹{youPay.toLocaleString('en-IN')}</span>
                             </div>
                           </div>
                        </div>

                        {/* Payment Status */}
                        {claim.status === ClaimStatus.APPROVED && (
                          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-6 animate-fade-in">
                             <div className="flex items-start gap-4">
                                <div className="p-3 bg-white rounded-full text-2xl shadow-sm">💰</div>
                                <div className="flex-1">
                                  <h4 className="font-bold text-emerald-800 mb-1">Payment Approved</h4>
                                  <p className="text-sm text-emerald-700 mb-4">
                                    Your claim has been settled. The amount of <b>₹{insurancePays.toLocaleString('en-IN')}</b> will be credited to your account within 3 business days.
                                  </p>
                                  
                                  {isEditingBank ? (
                                    <div className="bg-white p-4 rounded-lg border border-emerald-100 space-y-3">
                                       <input className="w-full text-sm p-2 border rounded" placeholder="Account Number" value={bankDetails.accountNumber} onChange={e => setBankDetails({...bankDetails, accountNumber: e.target.value})} />
                                       <input className="w-full text-sm p-2 border rounded" placeholder="IFSC Code" value={bankDetails.ifsc} onChange={e => setBankDetails({...bankDetails, ifsc: e.target.value})} />
                                       <div className="flex justify-end gap-2">
                                          <Button variant="ghost" onClick={() => setIsEditingBank(false)} className="text-xs">Cancel</Button>
                                          <Button onClick={saveBankDetails} className="text-xs">Save</Button>
                                       </div>
                                    </div>
                                  ) : (
                                    <div className="flex justify-between items-center bg-white/50 p-3 rounded-lg border border-emerald-100">
                                       <div className="text-sm">
                                          <span className="block font-bold text-emerald-900">{bankDetails.bankName || 'Bank Account'}</span>
                                          <span className="text-emerald-600">XXXX{bankDetails.accountNumber.slice(-4) || 'Not Set'}</span>
                                       </div>
                                       <button onClick={() => setIsEditingBank(true)} className="text-xs text-emerald-700 font-bold underline">Change</button>
                                    </div>
                                  )}
                                </div>
                             </div>
                          </div>
                        )}
                     </div>
                  ) : (
                     <div className="text-center py-10 bg-slate-50 rounded-xl border-dashed border-2">
                        <p className="text-slate-500 font-medium">Pending Analysis</p>
                        <p className="text-xs text-slate-400">Upload evidence to generate estimate.</p>
                     </div>
                  )}

                  {/* Refine Estimate / Upload Zone (Restored) */}
                  <div className="mt-8 border-t border-slate-200 pt-6">
                     <h4 className="font-bold text-sm text-slate-900 mb-2">Refine Estimate</h4>
                     <p className="text-xs text-slate-500 mb-4">Upload more photos/videos of damage to generate or update the cost breakdown.</p>
                     <div className="relative group border-2 border-dashed border-blue-200 hover:border-blue-400 bg-blue-50 hover:bg-blue-100 rounded-xl p-6 transition-colors text-center cursor-pointer">
                        <input 
                           type="file" 
                           multiple 
                           accept="image/*,video/*" 
                           className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                           onChange={(e) => { setUploadType('damage'); handleFileUpload(e); }}
                        />
                        {isUploading ? (
                           <div className="flex flex-col items-center">
                              <div className="animate-spin w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full mb-2"></div>
                              <span className="text-sm text-blue-700 font-bold">Analyzing Evidence...</span>
                           </div>
                        ) : (
                           <div className="flex flex-col items-center">
                              <span className="text-2xl mb-2">📸 📹</span>
                              <span className="text-sm font-bold text-blue-700">Click to Upload Evidence</span>
                              <span className="text-xs text-blue-500">Supports Multiple Images & Videos</span>
                           </div>
                        )}
                     </div>
                  </div>
               </div>
            </div>
          )}

          {/* Evidence Tab */}
           {activeTab === 'evidence' && (
             <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 animate-fade-in">
                <div className="flex justify-between mb-4">
                   <h3 className="font-bold">Media Gallery</h3>
                   <div className="relative">
                      <Button variant="secondary" className="text-xs h-8">Add Photo/Video</Button>
                      <input type="file" multiple accept="image/*,video/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={(e) => { setUploadType('damage'); handleFileUpload(e); }} />
                   </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                   {claim.photos.map((p, i) => (
                      <div key={i} className="rounded-lg overflow-hidden border border-slate-200 relative">
                         {isVideo(p.url) ? <video src={p.url} className="w-full h-32 object-cover" controls /> : <img src={p.url} className="w-full h-32 object-cover" alt="evidence" />}
                         {p.analysis?.breakdown && <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[10px] p-1 truncate">Est: ₹{p.analysis.breakdown.total.toLocaleString()}</div>}
                      </div>
                   ))}
                </div>
             </div>
          )}
        </div>
      </div>
      
      {/* Escalation Modal */}
      {showEscalationModal && (
         <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-2xl max-w-md w-full m-4">
               <h3 className="text-xl font-bold text-red-600 mb-2">Escalate Claim</h3>
               <textarea className="w-full border p-3 h-32 rounded-xl mb-4" placeholder="Reason..." value={escalationReason} onChange={e => setEscalationReason(e.target.value)} />
               <div className="flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => setShowEscalationModal(false)}>Cancel</Button>
                  <Button variant="danger" onClick={handleEscalate}>Submit</Button>
               </div>
            </div>
         </div>
      )}
    </div>
  );
};