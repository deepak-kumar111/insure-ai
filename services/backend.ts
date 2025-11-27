
import { Claim, ClaimStatus, ClaimType, Employee, CompanyRole, CalendarEvent, Policy, RepairQuote } from '../types';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

const STORAGE_KEY = 'insureai_claims_db_v4';
const EVENTS_KEY = 'insureai_events_db_v1';

// --- SUPABASE CREDENTIALS ---
const SUPABASE_URL = 'https://ohheptfcoieqafpvjlvs.supabase.co';
const SUPABASE_KEY = 'sb_publishable_yoMRLVTrHq4UI2bAQBaYvQ_OhQXH7SR';

// --- MOCK EMPLOYEES ---
export const EMPLOYEES: Employee[] = [
  { id: 'EMP-MGR-01', name: 'Aditi Sharma', role: 'Manager', email: 'aditi@insureai.in', avatar: '👩‍💼', workloadScore: 80 },
  { id: 'EMP-ADJ-01', name: 'Rahul Verma', role: 'Adjuster', managerId: 'EMP-MGR-01', email: 'rahul@insureai.in', avatar: '👨‍💼', workloadScore: 45 },
  { id: 'EMP-ADJ-02', name: 'Priya Patel', role: 'Adjuster', managerId: 'EMP-MGR-01', email: 'priya@insureai.in', avatar: '👩‍💻', workloadScore: 20 },
  { id: 'EMP-APR-01', name: 'Vikram Singh', role: 'Appraiser', managerId: 'EMP-MGR-01', email: 'vikram@insureai.in', avatar: '🔧', workloadScore: 60 },
  { id: 'EMP-INV-01', name: 'Arjun Das', role: 'Investigator', managerId: 'EMP-MGR-01', email: 'arjun@insureai.in', avatar: '🕵️‍♂️', workloadScore: 30 },
];

// --- MOCK POLICIES ---
export const MOCK_POLICIES: Record<string, Policy> = {
  'DEFAULT': {
    policyNumber: 'DEFAULT',
    type: 'Comprehensive',
    deductible: 2000,
    coverageLimit: 500000,
    inclusions: ['Accidental Damages', 'Third Party Liability', 'Fire & Explosion', 'Theft'],
    exclusions: ['Wear and Tear', 'Mechanical Breakdown', 'Driving without License', 'Drunk Driving']
  },
  'POL-123456': {
    policyNumber: 'POL-123456',
    type: 'Zero Depreciation',
    deductible: 1000,
    coverageLimit: 1200000,
    inclusions: ['Bumper to Bumper', 'Engine Protection', 'Consumables', 'Roadside Assistance'],
    exclusions: ['Intentional Damage', 'Nuclear Perils']
  }
};

const SEED_DATA: Claim[] = [
  {
    id: 'CLM-2023-8821',
    policyNumber: 'POL-123456',
    vehicleNumber: 'MH-02-AB-1234',
    incidentDate: '2023-10-15',
    location: 'Andheri East, Mumbai',
    description: 'Rear-ended by a truck at traffic signal.',
    status: ClaimStatus.APPROVED,
    type: ClaimType.COLLISION,
    comments: [{ author: 'Rahul Verma', text: 'Settlement processed via NEFT.', date: '2023-11-01T10:00:00Z', role: 'Adjuster' }],
    pendingTasks: [],
    photos: [],
    documents: [],
    createdAt: Date.now() - 10000000,
    assignments: { adjusterId: 'EMP-ADJ-01', assignmentReason: 'Location Match' },
    isFlaggedForFraud: false,
    isEstimateVerified: true,
    policeReportFiled: true,
    estimatedCost: 45000,
    costBreakdown: { 
      parts: 35000, 
      labor: 8000, 
      paint: 2000, 
      tax: 0, 
      total: 45000, 
      currency: 'INR',
      partList: [
        { name: 'Rear Bumper Assembly', cost: 15000 },
        { name: 'Tail Light (Right)', cost: 12000 },
        { name: 'Boot Lid Denting', cost: 8000 }
      ],
      laborHours: 10,
      laborRate: 800
    },
    bankDetails: {
      accountNumber: 'XXXX1234',
      ifsc: 'HDFC0001234',
      bankName: 'HDFC Bank',
      holderName: 'John Doe'
    }
  }
];

class BackendService {
  private supabase: SupabaseClient | null = null;
  private useLocalStorage: boolean = true;

  constructor() {
    // 1. Initialize Supabase
    if (SUPABASE_URL && SUPABASE_KEY) {
      try {
        this.supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
        this.useLocalStorage = false;
        console.log("🔌 Connected to Supabase Backend");
      } catch (e) {
        console.warn("⚠️ Supabase init failed. Falling back to LocalStorage.", e);
        this.useLocalStorage = true;
      }
    } else {
      console.log("💾 No Supabase credentials found. Using LocalStorage.");
    }

    // 2. Initialize LocalStorage if needed
    if (this.useLocalStorage && typeof window !== 'undefined') {
      const existing = localStorage.getItem(STORAGE_KEY);
      if (!existing) {
        this.saveToLocal(SEED_DATA);
      }
    }
  }

  // --- LOCAL STORAGE HELPERS ---
  private getFromLocal(): Claim[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : SEED_DATA;
    } catch (e) { return SEED_DATA; }
  }

  private saveToLocal(claims: Claim[]) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(claims));
  }

  // --- PUBLIC API ---

  async getClaims(): Promise<Claim[]> {
    if (this.supabase) {
      const { data, error } = await this.supabase
        .from('claims')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) {
        console.error("Supabase Error (getClaims):", error);
        // Fallback to local if fetch fails
        return this.getFromLocal().sort((a, b) => b.createdAt - a.createdAt);
      }
      
      // Map JSONB 'data' column back to Claim object and merge with top-level ID
      // If table is empty, return empty array
      if (!data) return [];
      
      return data.map((row: any) => ({ ...row.data, id: row.id }));
    }

    // LocalStorage Fallback
    await new Promise(resolve => setTimeout(resolve, 400));
    return this.getFromLocal().sort((a, b) => b.createdAt - a.createdAt);
  }

  async getClaimById(id: string): Promise<Claim | undefined> {
    if (this.supabase) {
      const { data, error } = await this.supabase.from('claims').select('*').eq('id', id).single();
      if (error) {
         console.error("Supabase Error (getClaimById):", error);
         return this.getFromLocal().find(c => c.id === id);
      }
      return data ? { ...data.data, id: data.id } : undefined;
    }
    return this.getFromLocal().find(c => c.id === id);
  }

  async createClaim(claimData: Partial<Claim>): Promise<Claim> {
    const adjusterId = claimData.type === ClaimType.COLLISION ? 'EMP-ADJ-01' : 'EMP-ADJ-02';
    
    const newClaim: Claim = {
      id: `CLM-${new Date().getFullYear()}-${Math.floor(Math.random() * 10000)}`,
      policyNumber: claimData.policyNumber || 'UNKNOWN',
      vehicleNumber: claimData.vehicleNumber || 'UNKNOWN',
      incidentDate: claimData.incidentDate || new Date().toISOString(),
      location: claimData.location || 'Unknown',
      description: claimData.description || '',
      status: ClaimStatus.SUBMITTED,
      type: claimData.type || ClaimType.UNKNOWN,
      comments: claimData.comments || [],
      pendingTasks: claimData.pendingTasks || [],
      photos: claimData.photos || [],
      documents: claimData.documents || [],
      createdAt: Date.now(),
      assignments: { adjusterId, assignmentReason: 'Auto-Routed by Type' },
      isFlaggedForFraud: claimData.type === ClaimType.THEFT,
      isEstimateVerified: false,
      policeReportFiled: claimData.policeReportFiled,
      bankDetails: {
        accountNumber: '',
        ifsc: '',
        bankName: '',
        holderName: ''
      }
    };

    if (this.supabase) {
      const { error } = await this.supabase
        .from('claims')
        .insert([{ id: newClaim.id, created_at: newClaim.createdAt, data: newClaim }]);
      
      if (error) {
         console.error("Supabase Error (createClaim):", error);
         // Fallback logic could go here, but for now we throw to alert the user
         throw new Error("Failed to save claim to database: " + error.message);
      }
      return newClaim;
    }

    // LocalStorage Fallback
    const claims = this.getFromLocal();
    this.saveToLocal([newClaim, ...claims]);
    return newClaim;
  }

  async updateClaim(updatedClaim: Claim): Promise<Claim> {
    if (this.supabase) {
      const { error } = await this.supabase
        .from('claims')
        .update({ data: updatedClaim })
        .eq('id', updatedClaim.id);
        
      if (error) {
        console.error("Supabase Error (updateClaim):", error);
        throw new Error("Failed to update claim: " + error.message);
      }
      return updatedClaim;
    }

    // LocalStorage Fallback
    const claims = this.getFromLocal();
    const index = claims.findIndex(c => c.id === updatedClaim.id);
    if (index !== -1) {
      claims[index] = updatedClaim;
      this.saveToLocal(claims);
      return updatedClaim;
    }
    throw new Error("Claim not found");
  }

  async getEmployees(): Promise<Employee[]> {
    return EMPLOYEES;
  }

  async getTeamMembers(managerId: string): Promise<Employee[]> {
    return EMPLOYEES.filter(e => e.managerId === managerId);
  }

  async reassignClaim(claimId: string, role: CompanyRole, employeeId: string): Promise<void> {
    // Determine new state
    let claim: Claim | undefined;
    if (this.supabase) {
      const { data } = await this.supabase.from('claims').select('*').eq('id', claimId).single();
      if(data) claim = { ...data.data, id: data.id };
    } else {
      claim = this.getFromLocal().find(c => c.id === claimId);
    }

    if (!claim) return;

    if (role === 'Adjuster') claim.assignments.adjusterId = employeeId;
    if (role === 'Appraiser') claim.assignments.appraiserId = employeeId;
    if (role === 'Investigator') claim.assignments.investigatorId = employeeId;
    
    claim.comments.push({
      author: 'System',
      role: 'Manager',
      text: `Reassigned ${role} to ${EMPLOYEES.find(e => e.id === employeeId)?.name}.`,
      date: new Date().toISOString()
    });

    await this.updateClaim(claim);
  }

  // --- POLICY & EXTERNAL SERVICES ---
  
  async getPolicyDetails(policyNumber: string): Promise<Policy> {
    return MOCK_POLICIES[policyNumber] || MOCK_POLICIES['DEFAULT'];
  }

  async requestShopQuotes(claimId: string): Promise<RepairQuote[]> {
    await new Promise(resolve => setTimeout(resolve, 1500));
    return [
      { id: 'Q1', shopName: 'GoMechanic Authorized', rating: 4.5, estimateAmount: 42000, estimatedCompletion: '5 Days', status: 'Received' },
      { id: 'Q2', shopName: 'Maruti Suzuki Service', rating: 4.8, estimateAmount: 48500, estimatedCompletion: '7 Days', status: 'Received' },
    ];
  }

  // --- CALENDAR ---
  async getEvents(userId?: string): Promise<CalendarEvent[]> {
    if (this.supabase) {
      const { data } = await this.supabase.from('events').select('*');
      if (data) return data.map((row: any) => row.data);
      return [];
    }

    const data = localStorage.getItem(EVENTS_KEY);
    return data ? JSON.parse(data) : [];
  }

  async createEvent(event: Partial<CalendarEvent>): Promise<CalendarEvent> {
    const newEvent: CalendarEvent = {
        id: `EVT-${Date.now()}`,
        title: event.title || 'Untitled',
        date: event.date || new Date().toISOString(),
        type: event.type || 'Meeting',
        assignedTo: event.assignedTo || '',
        claimId: event.claimId
     };

     if (this.supabase) {
       await this.supabase.from('events').insert([{ id: newEvent.id, data: newEvent }]);
       return newEvent;
     }

     const events = await this.getEvents();
     events.push(newEvent);
     localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
     return newEvent; 
  }
}

export const api = new BackendService();
