import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Gender, Student, StudentStatus } from '../types/tuition';

interface StudentFormModalProps {
  isOpen: boolean;
  editingStudent: Student | null;
  nextStudentId: string;
  defaultMonthlyFee: number;
  existingClasses: string[];
  onClose: () => void;
  onSubmit: (student: Student, isEdit: boolean) => Promise<void>;
}

export const StudentFormModal: React.FC<StudentFormModalProps> = ({
  isOpen,
  editingStudent,
  nextStudentId,
  defaultMonthlyFee,
  existingClasses,
  onClose,
  onSubmit,
}) => {
  const [studentId, setStudentId] = useState(nextStudentId);
  const [studentName, setStudentName] = useState('');
  const [gender, setGender] = useState<Gender>('Male');
  const [phone, setPhone] = useState('');
  const [classGroup, setClassGroup] = useState('');
  const [monthlyFee, setMonthlyFee] = useState(defaultMonthlyFee);
  const [registrationDate, setRegistrationDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [status, setStatus] = useState<StudentStatus>('Active');
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingStudent) {
      setStudentId(editingStudent.studentId);
      setStudentName(editingStudent.studentName);
      setGender(editingStudent.gender);
      setPhone(editingStudent.phone);
      setClassGroup(editingStudent.classGroup);
      setMonthlyFee(editingStudent.monthlyFee);
      setRegistrationDate(editingStudent.registrationDate);
      setStatus(editingStudent.status);
      setNotes(editingStudent.notes);
    } else {
      setStudentId(nextStudentId);
      setStudentName('');
      setGender('Male');
      setPhone('');
      setClassGroup(existingClasses[0] || 'Grade 1');
      setMonthlyFee(defaultMonthlyFee);
      setRegistrationDate(new Date().toISOString().slice(0, 10));
      setStatus('Active');
      setNotes('');
    }
  }, [isOpen, editingStudent, nextStudentId, defaultMonthlyFee, existingClasses]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim()) return;
    setIsSaving(true);
    try {
      await onSubmit(
        {
          studentId: studentId.trim(),
          studentName: studentName.trim(),
          gender,
          phone: phone.trim(),
          classGroup: classGroup.trim() || 'General',
          monthlyFee: Number(monthlyFee) || 0,
          registrationDate,
          status,
          notes: notes.trim(),
          rowNumber: editingStudent?.rowNumber,
        },
        Boolean(editingStudent)
      );
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">
            {editingStudent ? 'Edit Student Record' : 'Add New Student'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Student ID (Auto-Generated)
              </label>
              <input
                type="text"
                readOnly
                value={studentId}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Student Name *
              </label>
              <input
                type="text"
                required
                placeholder="e.g., Sokha Chan"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Gender
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                placeholder="e.g., 012 345 678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Class / Group *
              </label>
              <input
                type="text"
                required
                list="class-suggestions"
                placeholder="e.g., Grade 10A"
                value={classGroup}
                onChange={(e) => setClassGroup(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
              <datalist id="class-suggestions">
                {existingClasses.map((cls) => (
                  <option key={cls} value={cls} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Monthly Tuition Fee *
              </label>
              <input
                type="number"
                required
                min={0}
                step="0.01"
                value={monthlyFee}
                onChange={(e) =>
                  setMonthlyFee(parseFloat(e.target.value) || 0)
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Registration Date
              </label>
              <input
                type="date"
                required
                value={registrationDate}
                onChange={(e) => setRegistrationDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as StudentStatus)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Notes
            </label>
            <textarea
              rows={2}
              placeholder="Optional scholarship, guardian contact, or billing notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors disabled:opacity-60"
            >
              {isSaving
                ? 'Saving...'
                : editingStudent
                ? 'Review & Save Changes'
                : 'Save Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
