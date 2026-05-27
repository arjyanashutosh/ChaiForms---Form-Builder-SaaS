"use client";

import React, { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { trpc } from "~/trpc/client";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Card, CardContent } from "~/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { Switch } from "~/components/ui/switch";
import { Textarea } from "~/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "~/components/ui/select";
import { toast } from "sonner";
import {
  ArrowLeft,
  Loader2,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Settings,
  Eye,
  Copy,
  Check,
  Type,
  AlignLeft,
  Mail,
  Hash,
  List,
  CheckSquare,
  ChevronDownSquare,
  Calendar,
  Star,
  Phone,
  Link as LinkIcon,
  Shield,
  Sparkles,
} from "lucide-react";
import { slugify, generateRandomString } from "@repo/utils";

// List of available question types with icons and descriptors
const QUESTION_TYPES = [
  { type: "short_text", label: "Short Text", icon: Type },
  { type: "long_text", label: "Long Text", icon: AlignLeft },
  { type: "email", label: "Email Address", icon: Mail },
  { type: "number", label: "Number", icon: Hash },
  { type: "single_select", label: "Single Select", icon: List },
  { type: "multi_select", label: "Multi Select", icon: CheckSquare },
  { type: "dropdown", label: "Dropdown Menu", icon: ChevronDownSquare },
  { type: "date", label: "Date Picker", icon: Calendar },
  { type: "rating", label: "Star Rating", icon: Star },
  { type: "phone", label: "Phone Number", icon: Phone },
  { type: "url", label: "Website URL", icon: LinkIcon },
];

export default function FormBuilder() {
  const params = useParams();
  const formId = params.id as string;
  const router = useRouter();
  
  const [fields, setFields] = useState<any[]>([]);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<"PUBLIC" | "UNLISTED" | "PRIVATE">("PRIVATE");
  const [slug, setSlug] = useState("");
  const [isPublished, setIsPublished] = useState(false);
  const [password, setPassword] = useState("");
  
  const [saveStatus, setSaveStatus] = useState<"SAVED" | "SAVING" | "ERROR">("SAVED");
  const [copiedLink, setCopiedLink] = useState(false);

  // tRPC Queries and Mutations
  const { data: formData, isLoading, refetch, error, isError } = trpc.form.getById.useQuery(
    { id: formId },
    {
      refetchOnWindowFocus: false,
    }
  );

  // Handle load errors
  useEffect(() => {
    if (isError && error) {
      toast.error(error.message || "Failed to load form builder");
      router.push("/dashboard");
    }
  }, [isError, error, router]);

  const updateFormMutation = trpc.form.update.useMutation({
    onSuccess: () => {
      setSaveStatus("SAVED");
    },
    onError: () => {
      setSaveStatus("ERROR");
      toast.error("Failed to auto-save form settings");
    },
  });

  const updateFieldsMutation = trpc.form.updateFields.useMutation({
    onSuccess: (data) => {
      setFields(data);
      setSaveStatus("SAVED");
    },
    onError: () => {
      setSaveStatus("ERROR");
      toast.error("Failed to auto-save question items");
    },
  });

  // Sync loaded database state to client state
  useEffect(() => {
    if (formData) {
      setTitle(formData.title);
      setDescription(formData.description || "");
      setVisibility(formData.visibility as any);
      setSlug(formData.slug);
      setIsPublished(formData.isPublished);
      setFields(formData.fields || []);
      if (formData.fields && formData.fields.length > 0 && !selectedFieldId) {
        setSelectedFieldId(formData.fields[0]?.id ?? null);
      }
    }
  }, [formData]);

  // Debounced auto-save logic
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const triggerAutoSave = (updatedFields: any[], formSettings?: any) => {
    setSaveStatus("SAVING");
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    
    saveTimeoutRef.current = setTimeout(() => {
      // 1. Save general settings if supplied
      if (formSettings) {
        updateFormMutation.mutate({
          id: formId,
          ...formSettings,
        });
      }
      
      // 2. Save fields configuration
      updateFieldsMutation.mutate({
        formId,
        fields: updatedFields.map((f) => ({
          id: f.id.startsWith("temp-") ? undefined : f.id, // Temp IDs omitted so DB inserts them
          type: f.type,
          label: f.label,
          description: f.description,
          placeholder: f.placeholder,
          isRequired: f.isRequired,
          options: f.options,
          validationRules: f.validationRules,
          conditionalLogic: f.conditionalLogic,
        })),
      });
    }, 1500); // 1.5 seconds debounce
  };

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, []);

  const handleFieldChange = (fieldId: string, updates: Partial<any>) => {
    const updated = fields.map((f) => {
      if (f.id === fieldId) {
        return { ...f, ...updates };
      }
      return f;
    });
    setFields(updated);
    triggerAutoSave(updated);
  };

  const handleAddField = (type: string) => {
    const tempId = `temp-${generateRandomString(6)}`;
    const defaultLabel = `Untitled ${QUESTION_TYPES.find(q => q.type === type)?.label || "Question"}`;
    
    const newField = {
      id: tempId,
      type,
      label: defaultLabel,
      description: "",
      placeholder: "",
      isRequired: false,
      options: type === "single_select" || type === "multi_select" || type === "dropdown" ? ["Option 1", "Option 2"] : null,
      validationRules: [],
      conditionalLogic: [],
    };
    
    const updated = [...fields, newField];
    setFields(updated);
    setSelectedFieldId(tempId);
    triggerAutoSave(updated);
    toast.success(`Added ${newField.label}`);
  };

  const handleDeleteField = (id: string, label: string) => {
    const updated = fields.filter((f) => f.id !== id);
    setFields(updated);
    if (selectedFieldId === id) {
      setSelectedFieldId(updated.length > 0 ? updated[0].id : null);
    }
    triggerAutoSave(updated);
    toast.error(`Removed question: ${label}`);
  };

  const moveField = (index: number, direction: "UP" | "DOWN") => {
    if (direction === "UP" && index === 0) return;
    if (direction === "DOWN" && index === fields.length - 1) return;
    
    const targetIndex = direction === "UP" ? index - 1 : index + 1;
    const updated = [...fields];
    
    // Swap positions
    const temp = updated[index]!;
    updated[index] = updated[targetIndex]!;
    updated[targetIndex] = temp;
    
    setFields(updated);
    triggerAutoSave(updated);
  };

  const selectedField = fields.find((f) => f.id === selectedFieldId);

  const togglePublish = () => {
    const nextPublishedState = !isPublished;
    setIsPublished(nextPublishedState);
    triggerAutoSave(fields, { isPublished: nextPublishedState });
    toast.success(nextPublishedState ? "Form published successfully! Anyone with the link can fill it." : "Form offline (Draft).");
  };

  const handleGeneralSettingChange = (field: string, val: any) => {
    if (field === "title") setTitle(val);
    if (field === "description") setDescription(val);
    if (field === "visibility") setVisibility(val);
    if (field === "slug") setSlug(slugify(val));
    if (field === "password") setPassword(val);
    
    triggerAutoSave(fields, { [field]: val });
  };

  const copyShareLink = () => {
    const link = `${window.location.origin}/form/${slug}`;
    navigator.clipboard.writeText(link);
    setCopiedLink(true);
    toast.success("Public share link copied to clipboard!");
    setTimeout(() => setCopiedLink(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col justify-center items-center bg-[#09090b] text-white">
        <Loader2 className="h-10 w-10 animate-spin text-purple-600 mb-4" />
        <p className="text-muted-foreground animate-pulse">Brewing builder layout...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#09090b] text-white">
      {/* Top Navbar */}
      <header className="h-16 border-b border-zinc-800 bg-[#09090b]/80 backdrop-blur-md flex items-center justify-between px-6 z-20 sticky top-0">
        <div className="flex items-center gap-4">
          <Link href="/dashboard" className="p-2 hover:bg-zinc-800 rounded-lg transition-colors text-muted-foreground hover:text-white">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="flex items-center gap-2">
            <span className="text-xl">☕</span>
            <span className="font-bold text-lg hidden md:block">Builder Workspace</span>
            <span className="px-2 py-0.5 rounded-full bg-zinc-800 text-[10px] font-semibold text-zinc-400">
              {isPublished ? "PUBLISHED" : "DRAFT"}
            </span>
          </div>
        </div>

        {/* Saved Indicators */}
        <div className="flex items-center gap-6">
          <div className="text-xs flex items-center gap-2">
            {saveStatus === "SAVED" && (
              <span className="text-emerald-500 font-medium flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Changes auto-saved
              </span>
            )}
            {saveStatus === "SAVING" && (
              <span className="text-amber-500 font-medium flex items-center gap-1.5 animate-pulse">
                <Loader2 className="h-3 w-3 animate-spin text-amber-500" />
                Saving updates...
              </span>
            )}
            {saveStatus === "ERROR" && (
              <span className="text-red-500 font-medium">Auto-save error</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!isPublished}
              onClick={copyShareLink}
              className="border-zinc-800 hover:bg-zinc-800 text-zinc-300 hover:text-white cursor-pointer"
            >
              {copiedLink ? <Check className="h-4 w-4 text-emerald-500 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
              Share
            </Button>
            <Button
              variant="outline"
              size="sm"
              asChild
              className="border-zinc-800 hover:bg-zinc-800 text-zinc-300 hover:text-white"
            >
              <Link href={`/form/${slug}`} target="_blank">
                <Eye className="h-4 w-4 mr-2" />
                Preview
              </Link>
            </Button>
            <Button
              size="sm"
              onClick={togglePublish}
              className={`cursor-pointer ${isPublished ? "bg-amber-600 hover:bg-amber-500 text-white" : "bg-purple-600 hover:bg-purple-500 text-white"}`}
            >
              <Sparkles className="h-4 w-4 mr-2" />
              {isPublished ? "Unpublish" : "Publish Form"}
            </Button>
          </div>
        </div>
      </header>

      {/* Main Grid Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden h-[calc(screen-16)]">
        
        {/* LEFT COLUMN: Question types & Quick Add (Col 1-3) */}
        <aside className="lg:col-span-3 border-r border-zinc-800 p-6 overflow-y-auto space-y-6">
          <div>
            <h3 className="text-sm font-semibold text-zinc-400 uppercase tracking-wider mb-3">Form Questions</h3>
            <p className="text-xs text-muted-foreground mb-4">Click to append a new interactive question slide to your form:</p>
            
            <div className="grid grid-cols-1 gap-2">
              {QUESTION_TYPES.map((q) => {
                const IconComponent = q.icon;
                return (
                  <button
                    key={q.type}
                    onClick={() => handleAddField(q.type)}
                    className="flex items-center gap-3 w-full p-3 rounded-xl bg-zinc-900/50 hover:bg-zinc-900 border border-zinc-800 hover:border-purple-500/20 text-left transition-all group cursor-pointer text-sm font-medium"
                  >
                    <span className="p-2 rounded-lg bg-zinc-800 text-purple-400 group-hover:text-white group-hover:bg-purple-600 transition-colors">
                      <IconComponent className="h-4 w-4" />
                    </span>
                    {q.label}
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* MIDDLE COLUMN: Form Preview & Order (Col 4-8) */}
        <main className="lg:col-span-5 p-8 overflow-y-auto bg-zinc-950/20 flex flex-col items-center">
          <div className="w-full max-w-xl space-y-6 pb-20">
            
            {/* Main Form Title Edit */}
            <div className="p-6 rounded-2xl border border-zinc-800 bg-zinc-900/20 backdrop-blur-sm space-y-3 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-[4px] h-full bg-gradient-to-b from-purple-500 to-indigo-500" />
              <Input
                value={title}
                onChange={(e) => handleGeneralSettingChange("title", e.target.value)}
                className="text-2xl font-bold bg-transparent border-0 p-0 focus-visible:ring-0 focus-visible:ring-offset-0 text-white placeholder-zinc-700"
                placeholder="Untitled Form Title"
              />
              <Textarea
                value={description}
                onChange={(e) => handleGeneralSettingChange("description", e.target.value)}
                className="bg-transparent border-0 p-0 focus-visible:ring-0 focus-visible:ring-offset-0 text-muted-foreground resize-none h-16 min-h-[40px] placeholder-zinc-700 text-sm"
                placeholder="Give your respondents a short overview context of this form..."
              />
            </div>

            {/* Fields List */}
            <div className="space-y-4">
              {fields.length === 0 ? (
                <div className="p-12 text-center border-2 border-dashed border-zinc-800 rounded-2xl text-muted-foreground flex flex-col items-center justify-center space-y-3">
                  <span className="text-3xl">🧩</span>
                  <p className="text-sm font-medium">Your form is empty!</p>
                  <p className="text-xs text-zinc-500">Append questions from the left sidebar to start building.</p>
                </div>
              ) : (
                fields.map((field, index) => {
                  const qMeta = QUESTION_TYPES.find(q => q.type === field.type);
                  const Icon = qMeta?.icon || Type;
                  const isSelected = field.id === selectedFieldId;
                  
                  return (
                    <Card
                      key={field.id}
                      onClick={() => setSelectedFieldId(field.id)}
                      className={`relative overflow-hidden cursor-pointer transition-all border ${isSelected ? "border-purple-600 bg-purple-600/5 shadow-lg shadow-purple-500/5" : "border-zinc-800 bg-[#09090b]/80 hover:bg-zinc-900/50"}`}
                    >
                      <CardContent className="p-5 flex items-start gap-4">
                        {/* Order Handle Index */}
                        <div className="font-mono text-xs text-zinc-600 select-none mt-1">
                          {String(index + 1).padStart(2, "0")}
                        </div>

                        {/* Icon type */}
                        <div className={`p-2 rounded-lg ${isSelected ? "bg-purple-600 text-white" : "bg-zinc-800 text-zinc-400"}`}>
                          <Icon className="h-4 w-4" />
                        </div>

                        {/* Content summary */}
                        <div className="flex-1 space-y-1 overflow-hidden">
                          <h4 className="text-sm font-semibold text-slate-200 truncate flex items-center gap-2">
                            {field.label || "Untitled Question"}
                            {field.isRequired && <span className="text-purple-400 text-xs font-bold">*</span>}
                          </h4>
                          <p className="text-xs text-muted-foreground truncate">{field.placeholder || "No placeholder text"}</p>
                          
                          {/* Option counts visual */}
                          {field.options && (
                            <div className="flex gap-1.5 pt-2 flex-wrap">
                              {field.options.map((opt: string, idx: number) => (
                                <span key={idx} className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-800 border border-zinc-700 text-zinc-400">
                                  {opt}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Move & Delete Handles */}
                        <div className="flex items-center gap-1 opacity-60 hover:opacity-100 transition-opacity self-center">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              moveField(index, "UP");
                            }}
                            disabled={index === 0}
                            className="p-1.5 hover:bg-zinc-800 text-zinc-400 rounded-md disabled:opacity-20 cursor-pointer"
                          >
                            <ChevronUp className="h-4 w-4" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              moveField(index, "DOWN");
                            }}
                            disabled={index === fields.length - 1}
                            className="p-1.5 hover:bg-zinc-800 text-zinc-400 rounded-md disabled:opacity-20 cursor-pointer"
                          >
                            <ChevronDown className="h-4 w-4" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteField(field.id, field.label);
                            }}
                            className="p-1.5 hover:bg-red-950/40 text-red-400 rounded-md cursor-pointer ml-1"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })
              )}
            </div>

          </div>
        </main>

        {/* RIGHT COLUMN: Selected Field Advanced Customizer (Col 9-12) */}
        <aside className="lg:col-span-4 border-l border-zinc-800 p-6 overflow-y-auto">
          <Tabs defaultValue="field" className="w-full">
            <TabsList className="grid grid-cols-2 bg-zinc-900 border border-zinc-800 p-1 rounded-xl mb-6">
              <TabsTrigger value="field" className="rounded-lg data-[state=active]:bg-purple-600 text-xs py-2 cursor-pointer">
                <Settings className="h-4 w-4 mr-2" />
                Question Setup
              </TabsTrigger>
              <TabsTrigger value="form" className="rounded-lg data-[state=active]:bg-purple-600 text-xs py-2 cursor-pointer">
                <Shield className="h-4 w-4 mr-2" />
                Form Settings
              </TabsTrigger>
            </TabsList>

            {/* TAB 1: FIELD CONFIGURATION SETTINGS */}
            <TabsContent value="field" className="space-y-6 outline-none">
              {!selectedField ? (
                <div className="p-12 text-center text-muted-foreground flex flex-col justify-center items-center space-y-2 h-96">
                  <span className="text-4xl text-zinc-700">👈</span>
                  <p className="text-sm font-semibold">Select a question card</p>
                  <p className="text-xs text-zinc-500">Select any question card in the middle preview grid to start customizing it here.</p>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
                    <span className="text-xs font-semibold text-purple-400 uppercase tracking-wider">
                      Question Type: {QUESTION_TYPES.find(q => q.type === selectedField.type)?.label}
                    </span>
                  </div>

                  {/* Question Label */}
                  <div className="space-y-2">
                    <Label htmlFor="field-label" className="text-sm text-zinc-300">Question Title / Label</Label>
                    <Input
                      id="field-label"
                      value={selectedField.label}
                      onChange={(e) => handleFieldChange(selectedField.id, { label: e.target.value })}
                      className="bg-zinc-900/50 border-zinc-800 text-white rounded-lg focus:border-purple-500/40"
                    />
                  </div>

                  {/* Description / Help Text */}
                  <div className="space-y-2">
                    <Label htmlFor="field-desc" className="text-sm text-zinc-300">Helpful Description (Optional)</Label>
                    <Textarea
                      id="field-desc"
                      value={selectedField.description || ""}
                      onChange={(e) => handleFieldChange(selectedField.id, { description: e.target.value })}
                      className="bg-zinc-900/50 border-zinc-800 text-white rounded-lg focus:border-purple-500/40 resize-none h-18 text-xs"
                      placeholder="Add sub-text to guide respondents (e.g. 'e.g. format: +1...')"
                    />
                  </div>

                  {/* Placeholder text (Applicable for input fields) */}
                  {["short_text", "long_text", "email", "number", "phone", "url"].includes(selectedField.type) && (
                    <div className="space-y-2">
                      <Label htmlFor="field-placeholder" className="text-sm text-zinc-300">Placeholder Text</Label>
                      <Input
                        id="field-placeholder"
                        value={selectedField.placeholder || ""}
                        onChange={(e) => handleFieldChange(selectedField.id, { placeholder: e.target.value })}
                        className="bg-zinc-900/50 border-zinc-800 text-white rounded-lg focus:border-purple-500/40 text-xs"
                        placeholder="Add faint prompt text..."
                      />
                    </div>
                  )}

                  {/* Required Toggle */}
                  <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/40 border border-zinc-800">
                    <div className="space-y-0.5">
                      <Label className="text-sm font-medium text-slate-300">Mandatory Answer</Label>
                      <p className="text-[10px] text-muted-foreground">Respondents must fill this slide before submitting</p>
                    </div>
                    <Switch
                      checked={selectedField.isRequired}
                      onCheckedChange={(checked) => handleFieldChange(selectedField.id, { isRequired: checked })}
                      className="cursor-pointer"
                    />
                  </div>

                  {/* OPTION CONFIGURATIONS FOR MULTI CHOICE / LISTS */}
                  {["single_select", "multi_select", "dropdown"].includes(selectedField.type) && (
                    <div className="space-y-3 pt-3 border-t border-zinc-800">
                      <Label className="text-sm text-zinc-300">Answer Options / Choices</Label>
                      <div className="space-y-2">
                        {Array.isArray(selectedField.options) &&
                          selectedField.options.map((opt: string, optIdx: number) => (
                            <div key={optIdx} className="flex items-center gap-2">
                              <Input
                                value={opt}
                                onChange={(e) => {
                                  const updatedOpts = [...selectedField.options];
                                  updatedOpts[optIdx] = e.target.value;
                                  handleFieldChange(selectedField.id, { options: updatedOpts });
                                }}
                                className="bg-zinc-900/50 border-zinc-800 text-white rounded-lg text-xs"
                              />
                              <button
                                onClick={() => {
                                  const updatedOpts = selectedField.options.filter((_: any, idx: number) => idx !== optIdx);
                                  handleFieldChange(selectedField.id, { options: updatedOpts });
                                }}
                                disabled={selectedField.options.length <= 1}
                                className="p-2 hover:bg-zinc-800 text-red-400 hover:text-red-300 rounded-lg disabled:opacity-20 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          ))}
                        
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const updatedOpts = [...(selectedField.options || []), `Option ${selectedField.options.length + 1}`];
                            handleFieldChange(selectedField.id, { options: updatedOpts });
                          }}
                          className="w-full mt-1 border-zinc-800 hover:bg-zinc-800 border-dashed text-xs cursor-pointer"
                        >
                          <Plus className="h-3 w-3 mr-2" />
                          Add Option Choice
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* ZOD VALIDATION RULES CONFIGURATOR */}
                  {["short_text", "long_text", "number"].includes(selectedField.type) && (
                    <div className="space-y-4 pt-3 border-t border-zinc-800">
                      <Label className="text-sm text-zinc-300">Advanced Validations</Label>
                      
                      {selectedField.type === "number" ? (
                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <Label className="text-[10px] text-zinc-400">Min Value</Label>
                            <Input
                              type="number"
                              placeholder="e.g. 1"
                              value={selectedField.validationRules?.find((r: any) => r.type === "min")?.value ?? ""}
                              onChange={(e) => {
                                const rules = [...(selectedField.validationRules || [])].filter((r) => r.type !== "min");
                                if (e.target.value !== "") {
                                  rules.push({ type: "min", value: Number(e.target.value) });
                                }
                                handleFieldChange(selectedField.id, { validationRules: rules });
                              }}
                              className="bg-zinc-900/50 border-zinc-800 text-xs text-white"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[10px] text-zinc-400">Max Value</Label>
                            <Input
                              type="number"
                              placeholder="e.g. 100"
                              value={selectedField.validationRules?.find((r: any) => r.type === "max")?.value ?? ""}
                              onChange={(e) => {
                                const rules = [...(selectedField.validationRules || [])].filter((r) => r.type !== "max");
                                if (e.target.value !== "") {
                                  rules.push({ type: "max", value: Number(e.target.value) });
                                }
                                handleFieldChange(selectedField.id, { validationRules: rules });
                              }}
                              className="bg-zinc-900/50 border-zinc-800 text-xs text-white"
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <Label className="text-[10px] text-zinc-400">Min Characters</Label>
                              <Input
                                type="number"
                                placeholder="Min length"
                                value={selectedField.validationRules?.find((r: any) => r.type === "min")?.value ?? ""}
                                onChange={(e) => {
                                  const rules = [...(selectedField.validationRules || [])].filter((r) => r.type !== "min");
                                  if (e.target.value !== "") {
                                    rules.push({ type: "min", value: Number(e.target.value) });
                                  }
                                  handleFieldChange(selectedField.id, { validationRules: rules });
                                }}
                                className="bg-zinc-900/50 border-zinc-800 text-xs text-white"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[10px] text-zinc-400">Max Characters</Label>
                              <Input
                                type="number"
                                placeholder="Max length"
                                value={selectedField.validationRules?.find((r: any) => r.type === "max")?.value ?? ""}
                                onChange={(e) => {
                                  const rules = [...(selectedField.validationRules || [])].filter((r) => r.type !== "max");
                                  if (e.target.value !== "") {
                                    rules.push({ type: "max", value: Number(e.target.value) });
                                  }
                                  handleFieldChange(selectedField.id, { validationRules: rules });
                                }}
                                className="bg-zinc-900/50 border-zinc-800 text-xs text-white"
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <Label className="text-[10px] text-zinc-400">Custom RegEx Check Pattern</Label>
                            <Input
                              placeholder="e.g. ^[A-Z]{3}$"
                              value={selectedField.validationRules?.find((r: any) => r.type === "regex")?.value ?? ""}
                              onChange={(e) => {
                                const rules = [...(selectedField.validationRules || [])].filter((r) => r.type !== "regex");
                                if (e.target.value !== "") {
                                  rules.push({ type: "regex", value: e.target.value });
                                }
                                handleFieldChange(selectedField.id, { validationRules: rules });
                              }}
                              className="bg-zinc-900/50 border-zinc-800 text-xs text-white placeholder-zinc-700"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                </div>
              )}
            </TabsContent>

            {/* TAB 2: GENERAL FORM CONFIGURATION & PRIVACY SETTINGS */}
            <TabsContent value="form" className="space-y-6 outline-none">
              <div className="space-y-5">
                <span className="text-xs font-semibold text-purple-400 uppercase tracking-wider pb-3 block border-b border-zinc-800">
                  Form Settings & Visibility
                </span>

                {/* Form visibility */}
                <div className="space-y-2">
                  <Label htmlFor="form-visibility" className="text-sm text-zinc-300">Visibility Mode</Label>
                  <Select
                    value={visibility}
                    onValueChange={(val) => handleGeneralSettingChange("visibility", val)}
                  >
                    <SelectTrigger id="form-visibility" className="bg-zinc-900/50 border-zinc-800 rounded-lg text-white">
                      <SelectValue placeholder="Select visibility" />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-900 border-zinc-800 text-white rounded-lg">
                      <SelectItem value="PUBLIC" className="cursor-pointer hover:bg-zinc-800">
                        Public (Searchable in explore)
                      </SelectItem>
                      <SelectItem value="UNLISTED" className="cursor-pointer hover:bg-zinc-800">
                        Unlisted ( direct links only)
                      </SelectItem>
                      <SelectItem value="PRIVATE" className="cursor-pointer hover:bg-zinc-800">
                        Private (Creator workspace only)
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Custom slugs */}
                <div className="space-y-2">
                  <Label htmlFor="form-slug" className="text-sm text-zinc-300">Custom Access Link Slug</Label>
                  <div className="flex items-center gap-1 bg-zinc-900/50 border border-zinc-800 rounded-lg overflow-hidden px-3 focus-within:border-purple-500/40">
                    <span className="text-xs text-zinc-600 font-mono">/form/</span>
                    <Input
                      id="form-slug"
                      value={slug}
                      onChange={(e) => handleGeneralSettingChange("slug", e.target.value)}
                      className="bg-transparent border-0 p-0 text-xs focus-visible:ring-0 focus-visible:ring-offset-0 text-white font-mono"
                    />
                  </div>
                </div>

                {/* Password Protection */}
                <div className="space-y-2 pt-2 border-t border-zinc-800">
                  <Label htmlFor="form-pass" className="text-sm text-zinc-300 flex items-center gap-1.5">
                    <Shield className="h-4 w-4 text-purple-400" />
                    Password Protection (Optional)
                  </Label>
                  <Input
                    id="form-pass"
                    type="password"
                    placeholder="Enter password (empty to disable)"
                    value={password}
                    onChange={(e) => handleGeneralSettingChange("password", e.target.value)}
                    className="bg-zinc-900/50 border-zinc-800 text-xs text-white rounded-lg placeholder-zinc-700"
                  />
                  <p className="text-[10px] text-muted-foreground">Respondents will be prompted to enter this password before they can fill out the form slides.</p>
                </div>

              </div>
            </TabsContent>
          </Tabs>
        </aside>

      </div>
    </div>
  );
}
