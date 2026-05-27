"use client";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { trpc } from "~/trpc/client";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import { toast } from "sonner";
import { generateRandomString, generateUUID } from "@repo/utils";
import {
  Loader2,
  ArrowRight,
  Check,
  ChevronRight,
  ChevronLeft,
  Calendar as CalendarIcon,
  Star,
  Lock,
  Sparkles,
} from "lucide-react";

export default function PublicFormRenderer() {
  const params = useParams();
  const slug = params.slug as string;
  
  const [sessionId] = useState(() => generateUUID());
  
  // Navigation & Answers State
  const [currentStep, setCurrentStep] = useState<"WELCOME" | number | "THANKYOU">("WELCOME");
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [startTime] = useState(() => Date.now());

  // Password protection state
  const [password, setPassword] = useState("");
  const [isPasswordVerified, setIsPasswordVerified] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [isVerifyingPassword, setIsVerifyingPassword] = useState(false);

  // tRPC hooks
  const { data: form, isLoading, error } = trpc.form.getBySlug.useQuery({ slug }, {
    refetchOnWindowFocus: false,
  });

  const verifyPasswordMutation = trpc.response.verifyPassword.useMutation();
  const trackViewMutation = trpc.response.trackView.useMutation();
  const submitResponseMutation = trpc.response.submit.useMutation();

  // Track page view event once form details are loaded
  useEffect(() => {
    if (form) {
      trackViewMutation.mutate({
        formId: form.id,
        eventType: "VIEW",
        sessionId,
      });

      // If form doesn't have password, set password verified to true
      if (!form.hasPassword) {
        setIsPasswordVerified(true);
      }
    }
  }, [form]);

  // Handle password validation
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setPasswordError("Password is required");
      return;
    }
    setIsVerifyingPassword(true);
    setPasswordError("");
    try {
      await verifyPasswordMutation.mutateAsync({
        formId: form!.id,
        password,
      });
      setIsPasswordVerified(true);
      toast.success("Correct password! Loading form slides.");
    } catch (err: any) {
      setPasswordError(err.message || "Incorrect password");
    } finally {
      setIsVerifyingPassword(false);
    }
  };

  // Keyboard Navigation: Enter advances to next slide automatically
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        // Prevent default only if inside active form slides to prevent double-submits
        if (currentStep !== "THANKYOU") {
          e.preventDefault();
          handleNext();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentStep, answers, form]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col justify-center items-center bg-[#09090b] text-white">
        <Loader2 className="h-10 w-10 animate-spin text-purple-600 mb-4" />
        <p className="text-muted-foreground animate-pulse">Loading form container...</p>
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="min-h-screen flex flex-col justify-center items-center bg-[#09090b] text-white px-4">
        <div className="text-4xl mb-4">📴</div>
        <h1 className="text-xl font-bold text-slate-200">Form is Offline</h1>
        <p className="text-muted-foreground text-sm text-center max-w-sm mt-1">
          This form is private, has been archived, or does not exist.
        </p>
      </div>
    );
  }

  const fields = form.fields || [];
  const theme = (form.theme as any) || {};

  // Custom CSS theme properties
  const customStyles = {
    "--theme-primary": theme.primaryColor || "#6d28d9",
    "--theme-bg": theme.backgroundColor || "#09090b",
    "--theme-text": theme.textColor || "#f4f4f5",
  } as React.CSSProperties;

  const handleStart = () => {
    setCurrentStep(0);
    trackViewMutation.mutate({
      formId: form.id,
      eventType: "START",
      sessionId,
    });
  };

  // Slide client-side validation
  const validateField = (fieldIndex: number): boolean => {
    const field = fields[fieldIndex]!;
    const val = answers[field.id];

    // Enforce required validations
    if (field.isRequired) {
      if (val === undefined || val === null || val === "" || (Array.isArray(val) && val.length === 0)) {
        setValidationErrors({
          ...validationErrors,
          [field.id]: "This field is required",
        });
        return false;
      }
    }

    // Apply regex validations
    if (val && Array.isArray(field.validationRules)) {
      for (const rule of field.validationRules) {
        if (rule.type === "regex" && rule.value) {
          const reg = new RegExp(rule.value);
          if (!reg.test(String(val))) {
            setValidationErrors({
              ...validationErrors,
              [field.id]: rule.message || "Format pattern mismatch",
            });
            return false;
          }
        }
        if (rule.type === "min" && typeof rule.value === "number") {
          if (typeof val === "string" && val.length < rule.value) {
            setValidationErrors({ ...validationErrors, [field.id]: rule.message || `Minimum characters is ${rule.value}` });
            return false;
          }
          if (typeof val === "number" && val < rule.value) {
            setValidationErrors({ ...validationErrors, [field.id]: rule.message || `Minimum value is ${rule.value}` });
            return false;
          }
        }
        if (rule.type === "max" && typeof rule.value === "number") {
          if (typeof val === "string" && val.length > rule.value) {
            setValidationErrors({ ...validationErrors, [field.id]: rule.message || `Maximum characters is ${rule.value}` });
            return false;
          }
          if (typeof val === "number" && val > rule.value) {
            setValidationErrors({ ...validationErrors, [field.id]: rule.message || `Maximum value is ${rule.value}` });
            return false;
          }
        }
      }
    }

    // Clear errors on pass
    const newErrs = { ...validationErrors };
    delete newErrs[field.id];
    setValidationErrors(newErrs);
    return true;
  };

  const handleNext = () => {
    if (currentStep === "WELCOME") {
      handleStart();
      return;
    }

    const fieldIdx = currentStep as number;
    const isSlideValid = validateField(fieldIdx);
    if (!isSlideValid) {
      toast.error("Please answer the question accurately before proceeding");
      return;
    }

    if (fieldIdx < fields.length - 1) {
      setCurrentStep(fieldIdx + 1);
    } else {
      // Completed last slide, trigger submission!
      submitAnswers();
    }
  };

  const handlePrev = () => {
    if (currentStep === "WELCOME") return;
    const fieldIdx = currentStep as number;
    
    // Log drop off per field if backing out or dropping
    trackViewMutation.mutate({
      formId: form.id,
      eventType: "DROP_OFF",
      fieldId: fields[fieldIdx]?.id,
      sessionId,
    });

    if (fieldIdx === 0) {
      setCurrentStep("WELCOME");
    } else {
      setCurrentStep(fieldIdx - 1);
    }
  };

  const submitAnswers = async () => {
    const timeSpent = Math.round((Date.now() - startTime) / 1000);
    const submitLoader = toast.loading("Ingesting form submission...");
    try {
      await submitResponseMutation.mutateAsync({
        formId: form.id,
        sessionId,
        answers,
        completionTimeSeconds: timeSpent,
        password: form.hasPassword ? password : undefined,
      });
      toast.dismiss(submitLoader);
      toast.success("Submission received successfully!");
      setCurrentStep("THANKYOU");
    } catch (err: any) {
      toast.dismiss(submitLoader);
      toast.error(err.message || "Failed to submit answers");
    }
  };

  const handleAnswerSelect = (fieldId: string, value: any, multi = false) => {
    if (multi) {
      const prev = Array.isArray(answers[fieldId]) ? answers[fieldId] : [];
      const updated = prev.includes(value) ? prev.filter((v: any) => v !== value) : [...prev, value];
      setAnswers({ ...answers, [fieldId]: updated });
    } else {
      setAnswers({ ...answers, [fieldId]: value });
    }
  };

  // Password protection Gate
  if (!isPasswordVerified) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090b] px-4">
        <div className="w-full max-w-sm p-8 bg-zinc-900/40 backdrop-blur-xl border border-zinc-800 rounded-2xl shadow-2xl relative">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-purple-500 to-indigo-500 rounded-t-2xl" />
          
          <div className="flex flex-col items-center text-center space-y-4">
            <span className="p-3 bg-purple-600/10 text-purple-400 rounded-2xl">
              <Lock className="h-6 w-6 animate-pulse" />
            </span>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-white">Protected Form</h2>
              <p className="text-xs text-muted-foreground">This form requires an access password to view slides.</p>
            </div>
            
            <form onSubmit={handlePasswordSubmit} className="w-full space-y-4 pt-2">
              <Input
                type="password"
                placeholder="Access Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-zinc-950/80 border-zinc-800 focus:border-purple-500/50 text-center font-mono placeholder-zinc-700 text-sm"
              />
              {passwordError && (
                <p className="text-xs text-red-500 mt-1 font-medium">{passwordError}</p>
              )}
              <Button
                type="submit"
                disabled={isVerifyingPassword}
                className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white cursor-pointer py-5 text-sm"
              >
                {isVerifyingPassword ? <Loader2 className="h-4 w-4 animate-spin" /> : "Unlock & Start"}
              </Button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // Calculate Progress Percentages
  const progressPercent =
    currentStep === "WELCOME"
      ? 0
      : currentStep === "THANKYOU"
        ? 100
        : Math.round(((currentStep as number) / fields.length) * 100);

  return (
    <div
      style={customStyles}
      className="min-h-screen flex flex-col bg-[var(--theme-bg)] text-[var(--theme-text)] font-sans relative overflow-hidden transition-all duration-300"
    >
      {/* Decorative subtle header branding */}
      <header className="h-16 flex items-center justify-between px-6 z-10">
        <div className="flex items-center gap-2">
          <span className="font-extrabold text-sm opacity-50 tracking-widest uppercase">
            {form.title}
          </span>
        </div>
      </header>

      {/* Main Container Content */}
      <div className="flex-1 flex flex-col items-center justify-center max-w-2xl w-full mx-auto px-6 relative z-10">
        
        {/* STEP 1: WELCOME SCREEN */}
        {currentStep === "WELCOME" && (
          <div className="space-y-6 text-center md:text-left animate-in fade-in duration-500">
            <div className="space-y-3">
              <span className="h-12 w-12 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center text-white font-bold text-2xl shadow-lg shadow-purple-500/10">
                ☕
              </span>
              <h1 className="text-4xl font-extrabold text-white tracking-tight leading-tight pt-2">
                {theme.welcomeTitle || form.title}
              </h1>
              <p className="text-zinc-400 text-base max-w-md">
                {theme.welcomeDescription || form.description || "Press start to begin this questionnaire."}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
              <Button
                onClick={handleStart}
                style={{ backgroundColor: "var(--theme-primary)" }}
                className="hover:opacity-90 text-white font-semibold py-7 px-8 text-base shadow-lg shadow-purple-600/10 hover:shadow-purple-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center gap-2 cursor-pointer w-full sm:w-auto"
              >
                Start Form
                <ChevronRight className="h-5 w-5" />
              </Button>
              <span className="text-xs text-zinc-600 hidden sm:block">
                press <strong className="font-semibold text-zinc-500">Enter ↵</strong>
              </span>
            </div>
          </div>
        )}

        {/* STEP 2: DYNAMIC SLIDES QUESTIONS SCREEN */}
        {typeof currentStep === "number" && (() => {
          const currentField = fields[currentStep];
          if (!currentField) return null;

          return (
            <div key={currentStep} className="w-full space-y-6 animate-in slide-in-from-bottom duration-300">
              {/* Slide Question Number */}
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold px-2.5 py-0.5 rounded-full bg-purple-600/10 text-purple-400 border border-purple-500/10">
                  Question {currentStep + 1} of {fields.length}
                </span>
                {currentField.isRequired && (
                  <span className="text-purple-400 text-xs font-semibold uppercase tracking-wider">* Mandatory</span>
                )}
              </div>

              {/* Label and description */}
              <div className="space-y-2">
                <h2 className="text-2xl md:text-3xl font-bold text-white tracking-tight leading-snug">
                  {currentField.label}
                </h2>
                {currentField.description && (
                  <p className="text-zinc-400 text-sm">{currentField.description}</p>
                )}
              </div>

              {/* Render input elements contextually based on type */}
              <div className="py-4">
                {/* Short Text */}
                {currentField.type === "short_text" && (
                  <Input
                    placeholder={currentField.placeholder || "Type your answer here..."}
                    value={answers[currentField.id] || ""}
                    onChange={(e) => handleAnswerSelect(currentField.id, e.target.value)}
                    className="bg-transparent border-b-2 border-zinc-800 focus:border-purple-600 text-white rounded-none py-6 px-0 text-xl focus-visible:ring-0 focus-visible:ring-offset-0 placeholder-zinc-800"
                  />
                )}

                {/* Long Text */}
                {currentField.type === "long_text" && (
                  <Textarea
                    placeholder={currentField.placeholder || "Type your response..."}
                    value={answers[currentField.id] || ""}
                    onChange={(e) => handleAnswerSelect(currentField.id, e.target.value)}
                    className="bg-transparent border-2 border-zinc-800 focus:border-purple-600 text-white rounded-xl py-4 px-4 text-base focus-visible:ring-0 focus-visible:ring-offset-0 h-32 placeholder-zinc-800 resize-none"
                  />
                )}

                {/* Email Address */}
                {currentField.type === "email" && (
                  <Input
                    type="email"
                    placeholder={currentField.placeholder || "you@domain.com"}
                    value={answers[currentField.id] || ""}
                    onChange={(e) => handleAnswerSelect(currentField.id, e.target.value)}
                    className="bg-transparent border-b-2 border-zinc-800 focus:border-purple-600 text-white rounded-none py-6 px-0 text-xl focus-visible:ring-0 focus-visible:ring-offset-0 placeholder-zinc-800"
                  />
                )}

                {/* Numbers */}
                {currentField.type === "number" && (
                  <Input
                    type="number"
                    placeholder={currentField.placeholder || "e.g. 25"}
                    value={answers[currentField.id] || ""}
                    onChange={(e) => handleAnswerSelect(currentField.id, e.target.value)}
                    className="bg-transparent border-b-2 border-zinc-800 focus:border-purple-600 text-white rounded-none py-6 px-0 text-xl focus-visible:ring-0 focus-visible:ring-offset-0 placeholder-zinc-800 max-w-xs"
                  />
                )}

                {/* single choice or dropdown list */}
                {(currentField.type === "single_select" || currentField.type === "dropdown") && (
                  <div className="grid grid-cols-1 gap-2.5 max-w-md">
                    {Array.isArray(currentField.options) &&
                      currentField.options.map((opt: string, optIdx: number) => {
                        const isSelected = answers[currentField.id] === opt;
                        return (
                          <button
                            key={optIdx}
                            onClick={() => handleAnswerSelect(currentField.id, opt)}
                            className={`flex items-center gap-3 w-full p-4 rounded-xl border text-left transition-all cursor-pointer group text-sm font-medium ${isSelected ? "border-purple-600 bg-purple-600/10 text-white" : "border-zinc-800 bg-zinc-900/30 text-zinc-300 hover:bg-zinc-900/50"}`}
                          >
                            <span className={`w-5 h-5 rounded-lg flex items-center justify-center border font-mono text-[10px] ${isSelected ? "bg-purple-600 border-purple-600 text-white" : "border-zinc-700 bg-zinc-800 text-zinc-500"}`}>
                              {String.fromCharCode(65 + optIdx)}
                            </span>
                            {opt}
                          </button>
                        );
                      })}
                  </div>
                )}

                {/* multi select checkbox options */}
                {(currentField.type === "multi_select" || currentField.type === "checkbox") && (
                  <div className="grid grid-cols-1 gap-2.5 max-w-md">
                    {Array.isArray(currentField.options) &&
                      currentField.options.map((opt: string, optIdx: number) => {
                        const ansArr = Array.isArray(answers[currentField.id]) ? answers[currentField.id] : [];
                        const isSelected = ansArr.includes(opt);
                        return (
                          <button
                            key={optIdx}
                            onClick={() => handleAnswerSelect(currentField.id, opt, true)}
                            className={`flex items-center gap-3 w-full p-4 rounded-xl border text-left transition-all cursor-pointer group text-sm font-medium ${isSelected ? "border-purple-600 bg-purple-600/10 text-white" : "border-zinc-800 bg-zinc-900/30 text-zinc-300 hover:bg-zinc-900/50"}`}
                          >
                            <span className={`w-5 h-5 rounded flex items-center justify-center border font-mono text-[10px] ${isSelected ? "bg-purple-600 border-purple-600 text-white" : "border-zinc-700 bg-zinc-800"}`}>
                              {isSelected && <Check className="h-3 w-3" />}
                            </span>
                            {opt}
                          </button>
                        );
                      })}
                  </div>
                )}

                {/* Date Pickers */}
                {currentField.type === "date" && (
                  <Input
                    type="date"
                    value={answers[currentField.id] || ""}
                    onChange={(e) => handleAnswerSelect(currentField.id, e.target.value)}
                    className="bg-transparent border-b-2 border-zinc-800 focus:border-purple-600 text-white rounded-none py-6 px-0 text-xl focus-visible:ring-0 focus-visible:ring-offset-0 max-w-xs cursor-pointer"
                  />
                )}

                {/* Star Rating */}
                {currentField.type === "rating" && (
                  <div className="flex items-center gap-3">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = (answers[currentField.id] || 0) >= star;
                      return (
                        <button
                          key={star}
                          onClick={() => handleAnswerSelect(currentField.id, star)}
                          className="p-1.5 hover:scale-110 active:scale-95 transition-all text-zinc-700 hover:text-purple-400 cursor-pointer"
                        >
                          <Star className={`h-8 w-8 ${active ? "fill-purple-500 text-purple-500" : "text-zinc-700"}`} />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Error notifications */}
              {validationErrors[currentField.id] && (
                <p className="text-xs text-red-500 font-semibold animate-bounce mt-1">
                  ⚠️ {validationErrors[currentField.id]}
                </p>
              )}

              {/* Bottom Controls */}
              <div className="flex items-center gap-3 pt-6">
                <Button
                  onClick={handleNext}
                  disabled={submitResponseMutation.isPending}
                  style={{ backgroundColor: "var(--theme-primary)" }}
                  className="hover:opacity-90 text-white font-semibold py-6 px-6 text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  {currentStep === fields.length - 1 ? (
                    submitResponseMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Submitting answers...
                      </>
                    ) : (
                      <>
                        Submit Response
                        <Check className="h-4 w-4" />
                      </>
                    )
                  ) : (
                    <>
                      OK
                      <ChevronRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
                <button
                  onClick={handlePrev}
                  className="p-3.5 border border-zinc-800 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-900 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <span className="text-xs text-zinc-600 hidden sm:block ml-2">
                  press <strong className="font-semibold text-zinc-500">Enter ↵</strong>
                </span>
              </div>
            </div>
          );
        })()}

        {/* STEP 3: THANK YOU SCREEN */}
        {currentStep === "THANKYOU" && (
          <div className="space-y-5 text-center animate-in fade-in zoom-in duration-500">
            <div className="inline-flex p-4 rounded-3xl bg-emerald-600/10 text-emerald-500 mb-2">
              <Sparkles className="h-10 w-10 animate-bounce" />
            </div>
            <h1 className="text-4xl font-extrabold text-white tracking-tight leading-tight">
              {theme.thankyouTitle || "Submission Successful!"}
            </h1>
            <p className="text-zinc-400 text-base max-w-sm mx-auto">
              {theme.thankyouDescription || "Thank you! Your feedback has been recorded safely."}
            </p>
          </div>
        )}

      </div>

      {/* Interactive Bottom Progress Indicator */}
      <footer className="h-14 border-t border-zinc-900 bg-[#09090b]/50 backdrop-blur-md flex items-center justify-between px-6 z-10 sticky bottom-0 mt-auto">
        <div className="flex-1 max-w-md bg-zinc-900 h-1.5 rounded-full overflow-hidden relative">
          <div
            style={{ width: `${progressPercent}%`, backgroundColor: "var(--theme-primary)" }}
            className="h-full rounded-full transition-all duration-300"
          />
        </div>
        <div className="font-mono text-[10px] text-zinc-500 font-semibold pl-6">
          {progressPercent}% Complete
        </div>
      </footer>
    </div>
  );
}
