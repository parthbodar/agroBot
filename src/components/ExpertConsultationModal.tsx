/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  UserCheck, 
  Send, 
  Loader2, 
  FileText, 
  Activity, 
  ShieldCheck, 
  AlertCircle,
  Clock,
  LandPlot,
  Sprout
} from 'lucide-react';
import { db, auth, addDoc, serverTimestamp, OperationType, handleFirestoreError } from '../services/firebase';
import { collection } from 'firebase/firestore';

interface ExpertConsultationModalProps {
  isOpen: boolean;
  onClose: () => void;
  sessionTitle: string;
  sessionHistory?: string;
  attachedImages?: string[];
  diagnosticSummary?: any;
  defaultLocation?: string;
}

export default function ExpertConsultationModal({ 
  isOpen, 
  onClose, 
  sessionTitle,
  sessionHistory,
  attachedImages = [],
  diagnosticSummary,
  defaultLocation = ''
}: ExpertConsultationModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    cropType: '',
    location: defaultLocation,
    summary: '',
    priority: 'Standard'
  });

  useEffect(() => {
    if (isOpen && defaultLocation && !formData.location.trim()) {
      setFormData((prev) => ({ ...prev, location: defaultLocation }));
    }
  }, [isOpen, defaultLocation]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!auth.currentUser) {
      setSubmitError("Sign in is required to submit consultation dossiers.");
      return;
    }

    setIsSubmitting(true);
    
    try {
      await addDoc(collection(db, 'consultations'), {
        userId: auth.currentUser.uid,
        userEmail: auth.currentUser.email ? auth.currentUser.email.slice(0, 320) : null,
        userName: (auth.currentUser.displayName || "Anonymous Farmer").slice(0, 200),
        subject: `${formData.cropType} Diagnostic Request`.slice(0, 300),
        details: formData.summary.trim().slice(0, 10000),
        sessionHistory: (sessionHistory || "No history provided").slice(0, 100000),
        attachedImages: Array.isArray(attachedImages) ? attachedImages.slice(0, 20) : [],
        diagnosticSummary: diagnosticSummary || null,
        cropType: formData.cropType.trim().slice(0, 200),
        location: formData.location.trim().slice(0, 500),
        priority: formData.priority === 'Urgent' ? 'Urgent' : 'Standard',
        status: 'pending',
        createdAt: serverTimestamp()
      });

      setIsSubmitted(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'consultations');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-[#2D4635]/40 backdrop-blur-md z-[100] flex items-center justify-center p-2.5 min-[390px]:p-4 pt-safe pb-safe">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          className="bg-[#FAF9F6] w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border border-black/10 flex flex-col max-h-[92dvh]"
        >
          {/* Header */}
          <div className="p-4 min-[390px]:p-5 sm:p-6 md:p-8 border-b border-black/5 bg-white flex justify-between items-start gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5 text-emerald-700 mb-1.5 md:mb-2">
                <UserCheck className="w-4 h-4 md:w-5 md:h-5 shrink-0" />
                <span className="text-[10px] uppercase tracking-[0.25em] font-bold">Specialist Escalation</span>
              </div>
              <h2 className="font-serif text-xl min-[390px]:text-2xl md:text-3xl italic tracking-tight text-[#1A1A1A]">Consult human agronomist</h2>
              <p className="text-xs text-black/40 mt-1.5 md:mt-2 font-serif italic">Securely submit your query to our vetted agricultural expert network.</p>
            </div>
            <button 
              onClick={onClose}
              aria-label="Close Consultation Modal"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center hover:bg-black/5 rounded-full transition-colors -mr-1 shrink-0"
            >
              <X className="w-5 h-5 text-black/40" />
            </button>
          </div>

          <div className="overflow-y-auto p-4 min-[390px]:p-5 sm:p-6 md:p-8 flex-1">
            {isSubmitted ? (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-center py-12"
              >
                <div className="w-20 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-6 aspect-square">
                  <ShieldCheck className="w-10 h-10 text-emerald-600" />
                </div>
                <h3 className="font-serif text-2xl italic mb-3 text-[#2D4635]">Transmission Successful</h3>
                <p className="text-sm text-black/60 max-w-md mx-auto mb-8 font-serif leading-relaxed">
                  Your agricultural dossier has been encrypted and shared with our specialist network. An agronomist will review your case within 24-48 business hours.
                </p>
                <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-sm flex items-center gap-4 text-left max-w-sm mx-auto mb-8">
                   <Clock className="w-5 h-5 text-emerald-600 shrink-0" />
                   <div>
                     <p className="text-[10px] uppercase tracking-widest font-bold text-emerald-800">Review Status</p>
                     <p className="text-[11px] text-emerald-700 font-serif italic">Pending Professional Assignment</p>
                   </div>
                </div>
                <button 
                  onClick={onClose}
                  className="px-8 py-3 bg-[#2D4635] text-white text-[10px] uppercase tracking-widest font-bold rounded-sm hover:bg-emerald-900 transition-all shadow-xl"
                >
                  Return to Dashboard
                </button>
              </motion.div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5 md:space-y-8">
                {submitError && (
                  <div className="p-3.5 bg-red-50 border border-red-100 rounded-xl flex items-start gap-3 text-red-800">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="text-xs font-serif italic">{submitError}</p>
                  </div>
                )}
                {/* Session Context */}
                <div className="flex flex-col gap-4">
                  <div className="p-4 bg-black/5 rounded-sm border border-black/5 flex items-start gap-4">
                    <div className="p-2 bg-white rounded-full shadow-sm">
                      <FileText className="w-4 h-4 text-black/40" />
                    </div>
                    <div className="flex-1">
                      <p className="text-[8px] uppercase tracking-widest font-bold text-black/30 mb-1">Dossier Context</p>
                      <p className="text-sm font-serif italic text-black/80">{sessionHistory ? `Active Diagnostic Stream (${sessionTitle})` : sessionTitle}</p>
                      <p className="text-[9px] text-black/40 mt-1 uppercase tracking-tighter">AI Session history and context auto-attached</p>
                    </div>
                  </div>

                  {(attachedImages.length > 0 || diagnosticSummary) && (
                    <div className="p-4 border border-emerald-100 bg-emerald-50/30 rounded-sm">
                      <p className="text-[9px] uppercase tracking-widest font-bold text-emerald-800/40 mb-3">Included Assets</p>
                      <div className="flex flex-wrap gap-3">
                        {attachedImages.map((img, i) => (
                          <div key={i} className="w-12 h-12 rounded-sm border border-black/5 overflow-hidden shadow-sm">
                            <img src={img} alt="Evidence" className="w-full h-full object-cover" />
                          </div>
                        ))}
                        {diagnosticSummary && (
                          <div className="flex items-center gap-2 px-3 py-2 bg-white rounded-sm border border-emerald-100 shadow-sm">
                            <Activity className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="text-[10px] font-bold text-emerald-800">{diagnosticSummary.title} Report</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[9px] uppercase tracking-widest font-bold text-black/40 flex items-center gap-2">
                      <Sprout className="w-3 h-3" /> Crop Variety
                    </label>
                    <input 
                      required
                      type="text"
                      value={formData.cropType}
                      onChange={e => setFormData({...formData, cropType: e.target.value})}
                      placeholder="e.g. Heirloom Tomato, Winter Wheat"
                      className="w-full bg-white border border-black/10 p-3 text-sm font-serif italic focus:outline-none focus:border-emerald-600 transition-colors"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[9px] uppercase tracking-widest font-bold text-black/40 flex items-center gap-2">
                      <LandPlot className="w-3 h-3" /> Area / Location
                    </label>
                    <input 
                      required
                      type="text"
                      value={formData.location}
                      onChange={e => setFormData({...formData, location: e.target.value})}
                      placeholder="e.g. North Acre, Plot 12B"
                      className="w-full bg-white border border-black/10 p-3 text-sm font-serif italic focus:outline-none focus:border-emerald-600 transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[9px] uppercase tracking-widest font-bold text-black/40 flex items-center gap-2">
                    <Activity className="w-3 h-3" /> Challenge Summary
                  </label>
                  <textarea 
                    required
                    rows={4}
                    value={formData.summary}
                    onChange={e => setFormData({...formData, summary: e.target.value})}
                    placeholder="Describe the specific problem or unique situation that requires human expert review..."
                    className="w-full bg-white border border-black/10 p-3 text-sm font-serif italic focus:outline-none focus:border-emerald-600 transition-colors resize-none"
                  />
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 md:gap-6 pt-2 md:pt-4">
                  <div className="flex flex-wrap items-center justify-between sm:justify-start gap-3 sm:gap-4">
                    <label className="text-[9px] uppercase tracking-widest font-bold text-black/40 whitespace-nowrap">Urgency Level</label>
                    <div className="flex gap-2">
                      {['Standard', 'Urgent'].map(p => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setFormData({...formData, priority: p})}
                          className={`min-h-[38px] px-3.5 py-2 text-[9px] uppercase tracking-widest font-bold border transition-all rounded-lg ${
                            formData.priority === p 
                              ? 'bg-[#2D4635] text-white border-[#2D4635]' 
                              : 'bg-white text-black/40 border-black/10 hover:border-black/30'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  <button
                    disabled={isSubmitting}
                    className="w-full md:w-auto min-h-[46px] flex items-center justify-center gap-3 px-8 py-3.5 bg-[#2D4635] text-white text-[10px] uppercase tracking-widest font-bold rounded-xl shadow-xl hover:bg-emerald-900 transition-all disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Transmitting...</span>
                      </>
                    ) : (
                      <>
                        <span>Submit Dossier</span>
                        <Send className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>

                <div className="p-4 bg-emerald-50 rounded-sm flex items-start gap-4">
                  <AlertCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <p className="text-[9px] text-emerald-800/70 leading-relaxed font-serif italic">
                    By submitting this consultation, you acknowledge that your diagnostic record and history will be reviewed by human agricultural specialists.
                  </p>
                </div>
              </form>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
