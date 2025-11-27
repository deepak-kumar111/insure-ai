import React, { useState } from 'react';
import { Employee, CompanyRole } from '../../types';
import { EMPLOYEES } from '../../services/backend';
import { ManagerView } from './ManagerView';
import { StaffView } from './StaffView';

export const CompanyPortal: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<Employee | null>(null);

  if (!currentUser) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex flex-col items-center justify-center bg-slate-50">
        <div className="max-w-4xl w-full px-4">
          <div className="text-center mb-12">
            <h1 className="text-3xl font-bold text-slate-900 mb-4">InsureAI Internal Portal</h1>
            <p className="text-slate-500">Select your persona to access the workspace.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {EMPLOYEES.map((emp) => (
              <button
                key={emp.id}
                onClick={() => setCurrentUser(emp)}
                className="group bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:shadow-xl hover:border-blue-300 transition-all text-left flex flex-col items-center"
              >
                <div className="w-20 h-20 rounded-full bg-slate-100 flex items-center justify-center text-4xl mb-4 group-hover:scale-110 transition-transform">
                  {emp.avatar}
                </div>
                <h3 className="font-bold text-lg text-slate-900 mb-1">{emp.name}</h3>
                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide mb-4 ${
                  emp.role === 'Manager' ? 'bg-purple-100 text-purple-700' :
                  emp.role === 'Investigator' ? 'bg-red-100 text-red-700' :
                  emp.role === 'Appraiser' ? 'bg-orange-100 text-orange-700' :
                  'bg-blue-100 text-blue-700'
                }`}>
                  {emp.role}
                </span>
                <p className="text-xs text-slate-400 text-center">
                  {emp.role === 'Manager' ? 'Oversight & Assignments' : 'Claims Processing & Tasks'}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Internal Header */}
      <div className="bg-white border-b border-slate-200 px-6 py-3 flex justify-between items-center sticky top-0 z-40 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center text-xl">
             {currentUser.avatar}
          </div>
          <div>
            <h2 className="font-bold text-slate-900 leading-tight">{currentUser.name}</h2>
            <p className="text-xs text-slate-500">{currentUser.role} {currentUser.role !== 'Manager' && '• Team Alpha'}</p>
          </div>
        </div>
        <button 
          onClick={() => setCurrentUser(null)}
          className="text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          Switch Persona
        </button>
      </div>

      <div className="p-6 max-w-7xl mx-auto">
        {currentUser.role === 'Manager' ? (
          <ManagerView currentUser={currentUser} />
        ) : (
          <StaffView currentUser={currentUser} />
        )}
      </div>
    </div>
  );
};
