
import React, { useState, useEffect, useRef } from 'react';
import { Button } from '../ui/Button';
import { parseIncidentDetails, resolveLocationWithMaps } from '../../services/gemini';
import { ClaimType, ClaimStatus, Claim } from '../../types';
import { api } from '../../services/backend';

interface NewClaimFormProps {
  onSubmit: (claim: Partial<Claim>) => void;
  onCancel: () => void;
}

export const NewClaimForm: React.FC<NewClaimFormProps> = ({ onSubmit, onCancel }) => {
  const [step, setStep] = useState(1);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isListening, setIsListening] = useState(false);
  
  // Location State
  const [locationStatus, setLocationStatus] = useState<'idle' | 'locating' | 'found' | 'error'>('idle');
  const [locationCoords, setLocationCoords] = useState<{ lat: number; lng: number } | undefined>(undefined);
  const [resolvedAddress, setResolvedAddress] = useState<string>('');
  const [locationErrorMsg, setLocationErrorMsg] = useState('');

  // Form State
  const [policyNumber, setPolicyNumber] = useState('');
  const [isPolicyValid, setIsPolicyValid] = useState<boolean | null>(null);
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [description, setDescription] = useState('');
  const [policeReportFiled, setPoliceReportFiled] = useState(false);
  
  // AI Parsed Data
  const [parsedData, setParsedData] = useState<{
    date?: string;
    location?: string;
    type?: ClaimType;
    summary?: string;
  }>({});

  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    // 1. Speech Setup
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;

      recognitionRef.current.onresult = (event: any) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          }
        }
        if (finalTranscript) {
           setDescription(prev => prev + (prev ? ' ' : '') + finalTranscript);
        }
      };
    }
    
    fetchLocation();
  }, []);

  const fetchLocation = () => {
    if (!navigator.geolocation) {
      setLocationStatus('error');
      setLocationErrorMsg('Geolocation not supported');
      return;
    }

    setLocationStatus('locating');
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };
        setLocationCoords(coords);
        setLocationStatus('found');
        
        try {
          const address = await resolveLocationWithMaps(coords.lat, coords.lng);
          setResolvedAddress(address);
        } catch (e) {
          console.warn("Address resolution failed, using coords");
          setResolvedAddress(`${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`);
        }
      },
      (error) => {
        let errorMessage = error.message || "Unknown error";
        if (error.code === 1) errorMessage = "Permission denied. Please enable location.";
        if (error.code === 2) errorMessage = "Position unavailable.";
        if (error.code === 3) errorMessage = "Location request timed out.";
        console.error("Error getting location:", errorMessage);
        setLocationStatus('error');
        setLocationErrorMsg(errorMessage);
      },
      { enableHighAccuracy: false, timeout: 15000 }
    );
  };

  useEffect(() => {
    if (policyNumber.length > 5) {
      const timer = setTimeout(() => {
        setIsPolicyValid(policyNumber.toUpperCase().startsWith('POL')); 
      }, 500);
      return () => clearTimeout(timer);
    } else {
      setIsPolicyValid(null);
    }
  }, [policyNumber]);

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      recognitionRef.current?.start();
      setIsListening(true);
    }
  };

  const handleAnalyzeDescription = async () => {
    if (!description) return;
    setIsProcessing(true);
    try {
      const result = await parseIncidentDetails(description, locationCoords);
      setParsedData({
        date: result.incidentDate || new Date().toISOString(),
        location: result.location || resolvedAddress || "Unknown Location",
        type: result.type || ClaimType.OTHER,
        summary: result.summary || description
      });
      setStep(3);
    } catch (error) {
      console.error("AI Parsing failed", error);
      // Fallback
      setParsedData({
        date: new Date().toISOString(),
        location: resolvedAddress || "Unknown Location",
        type: ClaimType.OTHER,
        summary: description
      });
      setStep(3);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFinalSubmit = async () => {
    setIsProcessing(true);
    
    // Logic: Only ask for police report upload if filed
    const pendingTasks = ['Upload Damage Photos'];
    if (policeReportFiled) {
      pendingTasks.push('Upload Police Report');
    }

    const newClaimData: Partial<Claim> = {
      policyNumber,
      vehicleNumber,
      description: parsedData.summary || description,
      incidentDate: parsedData.date || new Date().toISOString(),
      location: resolvedAddress || parsedData.location || "Unknown Location",
      type: parsedData.type || ClaimType.UNKNOWN,
      status: ClaimStatus.SUBMITTED,
      pendingTasks: pendingTasks,
      policeReportFiled: policeReportFiled,
      comments: [{
        author: 'System',
        text: 'Claim initiated. Please provide photo evidence.',
        date: new Date().toISOString()
      }]
    };

    try {
      const createdClaim = await api.createClaim(newClaimData);
      onSubmit(createdClaim);
    } catch (e) {
      alert("Failed to submit claim. Please try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      {/* Header / Wizard Progress */}
      <div className="mb-8">
        <button onClick={onCancel} className="text-slate-500 hover:text-slate-900 mb-4 flex items-center text-sm font-medium">
          ← Cancel and return to dashboard
        </button>
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
           <h2 className="text-2xl font-bold text-slate-900 mb-6">File New Claim</h2>
           <div className="flex items-center">
             {[1, 2, 3].map((s) => (
               <div key={s} className="flex items-center flex-1 last:flex-none">
                 <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm ${
                    step >= s ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-400'
                 }`}>
                   {s}
                 </div>
                 <div className={`ml-2 text-sm font-medium ${step >= s ? 'text-blue-900' : 'text-slate-400'}`}>
                   {s === 1 ? 'Details' : s === 2 ? 'Incident' : 'Review'}
                 </div>
                 {s < 3 && <div className={`flex-1 h-1 mx-4 rounded ${step > s ? 'bg-blue-600' : 'bg-slate-100'}`}></div>}
               </div>
             ))}
           </div>
        </div>
      </div>

      <div className="bg-white p-8 rounded-2xl shadow-lg border border-slate-200 transition-all">
        {/* STEP 1: Policy & Vehicle */}
        {step === 1 && (
          <div className="space-y-6 animate-fade-in">
            <h3 className="text-xl font-bold text-slate-800">Policy Information</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Policy Number</label>
                <div className="relative">
                  <input
                    type="text"
                    value={policyNumber}
                    onChange={(e) => setPolicyNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. POL-123456"
                    className={`w-full p-4 pl-4 border rounded-xl focus:ring-4 focus:ring-opacity-20 outline-none transition-all ${
                      isPolicyValid === true ? 'border-emerald-500 focus:ring-emerald-500 bg-emerald-50/30' :
                      isPolicyValid === false ? 'border-red-500 focus:ring-red-500 bg-red-50/30' :
                      'border-slate-300 focus:ring-blue-500 focus:border-blue-500'
                    }`}
                  />
                  <div className="absolute right-4 top-4">
                    {isPolicyValid === true && <span className="text-emerald-600 font-bold text-sm flex items-center">✓ Verified</span>}
                    {isPolicyValid === false && <span className="text-red-600 font-bold text-sm">⚠ Invalid</span>}
                  </div>
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">Vehicle Registration</label>
                <input
                  type="text"
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. ABC-1234"
                  className="w-full p-4 border border-slate-300 rounded-xl focus:ring-4 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all"
                />
              </div>
            </div>
            <div className="flex justify-end pt-6 border-t border-slate-100">
              <Button disabled={!isPolicyValid || !vehicleNumber} onClick={() => setStep(2)}>Continue</Button>
            </div>
          </div>
        )}

        {/* STEP 2: Description & Voice */}
        {step === 2 && (
          <div className="space-y-6 animate-fade-in">
            <div className="flex justify-between items-center">
                <h3 className="text-xl font-bold text-slate-800">Tell us what happened</h3>
                <div className={`flex items-center px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                    locationStatus === 'found' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-blue-50 text-blue-700 border-blue-200 animate-pulse'
                }`}>
                    {locationStatus === 'found' ? '📍 GPS Locked' : '📡 Locating...'}
                </div>
            </div>
            
            <div className="relative group">
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the incident..."
                className="w-full h-64 p-6 border border-slate-300 rounded-xl outline-none resize-none bg-slate-50 focus:bg-white"
              />
              <div className="absolute bottom-6 right-6">
                <button
                  onClick={toggleListening}
                  className={`p-4 rounded-full shadow-lg flex items-center justify-center ${
                    isListening ? 'bg-red-500 text-white animate-pulse' : 'bg-blue-600 text-white'
                  }`}
                >
                  {isListening ? '🛑' : '🎙️'}
                </button>
              </div>
            </div>

            {/* Police Report Question */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
               <div>
                  <h4 className="font-bold text-slate-800 text-sm">Police Report Filed?</h4>
                  <p className="text-xs text-slate-500">Enable this if an FIR has been lodged.</p>
               </div>
               <div className="flex items-center gap-3">
                  <span className={`text-sm font-bold ${!policeReportFiled ? 'text-slate-900' : 'text-slate-400'}`}>No</span>
                  <button 
                    onClick={() => setPoliceReportFiled(!policeReportFiled)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${policeReportFiled ? 'bg-blue-600' : 'bg-slate-300'}`}
                  >
                    <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${policeReportFiled ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                  <span className={`text-sm font-bold ${policeReportFiled ? 'text-blue-600' : 'text-slate-400'}`}>Yes</span>
               </div>
            </div>

            <div className="flex justify-between pt-6 border-t border-slate-100">
              <Button variant="ghost" onClick={() => setStep(1)}>Back</Button>
              <Button 
                disabled={!description || description.length < 10}
                onClick={handleAnalyzeDescription}
                isLoading={isProcessing}
              >
                Analyze & Review
              </Button>
            </div>
          </div>
        )}

        {/* STEP 3: Review */}
        {step === 3 && (
          <div className="space-y-6 animate-fade-in">
            <h3 className="text-xl font-bold text-slate-800">Review Claim</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
               <div className="p-3 bg-slate-50 rounded border border-slate-200">
                  <span className="text-xs text-slate-500 uppercase">Type</span>
                  <p className="font-bold">{parsedData.type || "Collision (Default)"}</p>
               </div>
               <div className="p-3 bg-slate-50 rounded border border-slate-200">
                  <span className="text-xs text-slate-500 uppercase">Location</span>
                  <p className="font-bold">{parsedData.location || "Unknown Location"}</p>
               </div>
               <div className="p-3 bg-slate-50 rounded border border-slate-200">
                  <span className="text-xs text-slate-500 uppercase">Police Report</span>
                  <p className="font-bold">{policeReportFiled ? 'Yes - Required' : 'No'}</p>
               </div>
            </div>
            
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <span className="text-xs text-slate-500 uppercase">Description Summary</span>
                <p className="text-sm text-slate-800 mt-1">{parsedData.summary || description}</p>
            </div>

            <div className="flex justify-between pt-6 border-t border-slate-100">
              <Button variant="ghost" onClick={() => setStep(2)}>Back</Button>
              <Button onClick={handleFinalSubmit} isLoading={isProcessing}>Submit Claim</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
