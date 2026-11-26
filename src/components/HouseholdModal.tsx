import { useState } from 'react';
import { Bell, Check, Users, X } from 'lucide-react';
import { DIETARY_OPTIONS } from '../data/foodkeeper';
import { HouseholdProfile } from '../types';

interface HouseholdModalProps {
  isOpen: boolean;
  profile: HouseholdProfile;
  onClose: () => void;
  onSave: (updated: HouseholdProfile) => void;
}

export function HouseholdModal({
  isOpen,
  profile,
  onClose,
  onSave,
}: HouseholdModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [draft, setDraft] = useState<HouseholdProfile>(profile);
  const [notificationNote, setNotificationNote] = useState<string | null>(null);

  if (!isOpen) return null;

  const toggleDietary = (option: string) => {
    if (option === 'No Restrictions') {
      setDraft({ ...draft, dietaryPreferences: ['No Restrictions'] });
      return;
    }
    const withoutNone = draft.dietaryPreferences.filter(
      (p) => p !== 'No Restrictions'
    );
    const exists = withoutNone.includes(option);
    const next = exists
      ? withoutNone.filter((p) => p !== option)
      : [...withoutNone, option];
    setDraft({
      ...draft,
      dietaryPreferences: next.length ? next : ['No Restrictions'],
    });
  };

  const handleToggleBrowserNotifications = async () => {
    if (!('Notification' in window)) {
      setNotificationNote(
        'Browser notifications are unavailable here. Your daily morning digest stays pinned at the top of Use First.'
      );
      return;
    }

    if (draft.browserNotificationsEnabled) {
      setDraft({ ...draft, browserNotificationsEnabled: false });
      setNotificationNote(null);
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        setDraft({ ...draft, browserNotificationsEnabled: true });
        setNotificationNote('Daily browser alerts enabled.');
      } else {
        setDraft({ ...draft, browserNotificationsEnabled: false });
        setNotificationNote(
          'Notification permission was not granted. The in-app morning digest remains active.'
        );
      }
    } catch {
      setNotificationNote('Could not request browser permission.');
    }
  };

  const handleFinish = () => {
    onSave({ ...draft, onboardingCompleted: true });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="household-setup-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2
              id="household-setup-title"
              className="text-lg font-semibold text-slate-900 font-display"
            >
              Household Setup
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Step {step} of 3 · Scales recipe servings and morning alerts
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {[
              { id: 1 as const, label: '1. Household' },
              { id: 2 as const, label: '2. Dietary' },
              { id: 3 as const, label: '3. Alerts' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`min-h-[38px] px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  step === s.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 min-h-[240px] flex flex-col justify-between">
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-slate-800">
                <Users className="w-5 h-5 text-emerald-700" />
                <h3 className="text-base font-semibold font-display">
                  How many people do you usually cook for?
                </h3>
              </div>
              <p className="text-sm text-slate-600">
                Recipe quantities and shelf-life tips tailor automatically to your household size.
              </p>
              <div className="grid grid-cols-4 gap-2 pt-2">
                {[1, 2, 3, 4].map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setDraft({ ...draft, householdSize: size })}
                    className={`min-h-[52px] rounded-xl border text-center transition-colors ${
                      draft.householdSize === size
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900 font-semibold'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-base font-mono tabular-nums">
                      {size === 4 ? '4+' : size}
                    </span>
                    <span className="block text-xs text-slate-500 font-normal">
                      {size === 1 ? 'Solo' : 'People'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h3 className="text-base font-semibold font-display text-slate-900">
                Dietary preferences
              </h3>
              <p className="text-sm text-slate-600">
                Select any dietary rules so rescue recipes fit what your household actually eats.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {DIETARY_OPTIONS.map((option) => {
                  const selected = draft.dietaryPreferences.includes(option);
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => toggleDietary(option)}
                      className={`min-h-[42px] px-3 py-2 text-sm rounded-lg border flex items-center justify-between transition-colors text-left ${
                        selected
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900 font-medium'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate">{option}</span>
                      {selected && <Check className="w-4 h-4 text-emerald-700 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-slate-800">
                <Bell className="w-5 h-5 text-emerald-700" />
                <h3 className="text-base font-semibold font-display">
                  Daily Use-Soon Morning Alert
                </h3>
              </div>
              <p className="text-sm text-slate-600">
                Get one concise nudge when items enter their final 48 hours so you can plan dinner before shopping.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="reminder-time"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Preferred Morning Digest Time
                  </label>
                  <input
                    id="reminder-time"
                    type="time"
                    value={draft.morningReminderHour}
                    onChange={(e) =>
                      setDraft({ ...draft, morningReminderHour: e.target.value })
                    }
                    className="w-full min-h-[42px] px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={handleToggleBrowserNotifications}
                    className={`w-full min-h-[42px] px-3 py-2 text-sm font-medium rounded-lg border transition-colors ${
                      draft.browserNotificationsEnabled
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {draft.browserNotificationsEnabled
                      ? 'Browser Alerts Active'
                      : 'Enable Browser Alerts'}
                  </button>
                </div>
              </div>

              {notificationNote && (
                <p className="text-xs text-slate-600">{notificationNote}</p>
              )}
            </div>
          )}

          <div className="flex items-center justify-between pt-6 mt-6 border-t border-slate-200">
            <button
              type="button"
              onClick={() => (step > 1 ? setStep((step - 1) as 1 | 2) : onClose())}
              className="min-h-[42px] px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
            >
              {step > 1 ? 'Back' : 'Cancel'}
            </button>
            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((step + 1) as 2 | 3)}
                className="min-h-[42px] px-5 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
              >
                Next Step
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="min-h-[42px] px-5 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
              >
                Save Preferences
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
