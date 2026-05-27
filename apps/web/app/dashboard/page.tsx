"use client";

import React, { useState } from "react";
import { signOut, useSession } from "next-auth/react";
import { trpc } from "~/trpc/client";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "~/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "~/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "~/components/ui/table";
import { toast } from "sonner";
import Link from "next/link";
import {
  Plus,
  Loader2,
  Trash2,
  Copy,
  Edit2,
  BarChart3,
  ListFilter,
  FileSpreadsheet,
  Key,
  LogOut,
  Sparkles,
  Search,
  Check,
  TrendingUp,
  Eye,
  Calendar,
  Layers,
  HelpCircle,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";

export default function CreatorDashboard() {
  const { data: session, status } = useSession({ required: true });
  const [activeTab, setActiveTab] = useState("forms");
  
  // Create Form Dialog State
  const [newFormTitle, setNewFormTitle] = useState("");
  const [newFormDesc, setNewFormDesc] = useState("");
  const [isCreatingForm, setIsCreatingForm] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState("");
  
  // Selected Form for Analytics/Submissions View
  const [selectedFormId, setSelectedFormId] = useState<string | null>(null);

  // tRPC hooks
  const utils = trpc.useUtils();
  
  const { data: formsData, isLoading: isLoadingForms } = trpc.form.list.useQuery({
    search: searchQuery || undefined,
  });

  const createFormMutation = trpc.form.create.useMutation({
    onSuccess: (data) => {
      toast.success(`Form "${data?.title ?? "Untitled"}" brewed successfully!`);
      setIsCreateDialogOpen(false);
      setNewFormTitle("");
      setNewFormDesc("");
      utils.form.list.invalidate();
    },
    onError: (err) => {
      toast.error(err.message || "Failed to create form");
    },
  });

  const deleteFormMutation = trpc.form.delete.useMutation({
    onSuccess: () => {
      toast.error("Form archived and moved to soft delete storage");
      utils.form.list.invalidate();
    },
    onError: (err) => {
      toast.error(err.message || "Failed to archive form");
    },
  });

  const duplicateFormMutation = trpc.form.duplicate.useMutation({
    onSuccess: () => {
      toast.success("Form duplicated successfully!");
      utils.form.list.invalidate();
    },
    onError: (err) => {
      toast.error(err.message || "Failed to clone form");
    },
  });

  // Analytics queries (Conditional on selectedFormId)
  const { data: analyticsSummary, isLoading: isLoadingSummary } = trpc.analytics.getSummary.useQuery(
    { formId: selectedFormId || "" },
    { enabled: !!selectedFormId }
  );

  const { data: trendsData } = trpc.analytics.getDailyTrends.useQuery(
    { formId: selectedFormId || "" },
    { enabled: !!selectedFormId }
  );

  const { data: dropoffData } = trpc.analytics.getDropOffs.useQuery(
    { formId: selectedFormId || "" },
    { enabled: !!selectedFormId }
  );

  const { data: browserStats } = trpc.analytics.getBrowserStats.useQuery(
    { formId: selectedFormId || "" },
    { enabled: !!selectedFormId }
  );

  // Submissions list query
  const { data: submissionsData, isLoading: isLoadingSubmissions } = trpc.response.listSubmissions.useQuery(
    { formId: selectedFormId || "", limit: 100 },
    { enabled: !!selectedFormId }
  );

  const handleCreateFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFormTitle) {
      toast.error("Form title is required");
      return;
    }
    createFormMutation.mutate({
      title: newFormTitle,
      description: newFormDesc,
    });
  };

  const copySlugLink = (slug: string) => {
    const link = `${window.location.origin}/form/${slug}`;
    navigator.clipboard.writeText(link);
    toast.success("Public link copied to clipboard!");
  };

  // CSV Exporter Utility
  const handleExportCsv = () => {
    if (!submissionsData || submissionsData.submissions.length === 0) {
      toast.error("No submissions available to export");
      return;
    }

    const { submissions, fields } = submissionsData;
    
    // Headers: Metadata + question labels
    const headers = ["Respondent Email", "Completion Duration (s)", "Submission Date", ...fields.map((f: any) => f.label)];
    
    const rows = submissions.map((sub: any) => {
      const answersRow = fields.map((field: any) => {
        const val = sub.answers[field.id];
        if (val === undefined || val === null) return "";
        return Array.isArray(val) ? val.join("; ") : String(val);
      });

      return [
        sub.respondentEmail || "Anonymous",
        sub.completionTimeSeconds || 0,
        new Date(sub.createdAt).toLocaleDateString(),
        ...answersRow
      ];
    });

    const csvContent = [headers.join(","), ...rows.map((e: any) => e.map((val: any) => `"${String(val).replace(/"/g, '""')}"`).join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `chaiforms_export_${selectedFormId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("CSV export downloaded successfully!");
  };

  if (status === "loading" || !session) {
    return (
      <div className="min-h-screen flex flex-col justify-center items-center bg-[#09090b] text-white">
        <Loader2 className="h-10 w-10 animate-spin text-purple-600 mb-4" />
        <p className="text-muted-foreground animate-pulse font-medium">Validating workspace sessions...</p>
      </div>
    );
  }

  const formsList = formsData?.forms || [];

  return (
    <div className="min-h-screen bg-[#09090b] text-white flex flex-col font-sans">
      
      {/* Top Navbar */}
      <nav className="h-16 border-b border-zinc-800 bg-[#09090b]/80 backdrop-blur-md px-6 flex items-center justify-between z-10 sticky top-0">
        <div className="flex items-center gap-2.5">
          <span className="h-9 w-9 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center text-white font-bold text-lg shadow-md shadow-purple-500/10">
            ☕
          </span>
          <span className="font-extrabold text-lg bg-gradient-to-r from-purple-200 to-white bg-clip-text text-transparent">
            ChaiForms
          </span>
          <span className="text-xs text-zinc-500 hidden sm:inline border-l border-zinc-800 pl-3 font-mono">
            SaaS Creator Console
          </span>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <p className="text-xs text-white font-semibold">{session.user?.name}</p>
            <p className="text-[10px] text-zinc-500 capitalize">{session.user?.email}</p>
          </div>
          
          <button
            onClick={() => signOut({ callbackUrl: "/signin" })}
            className="p-2 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-lg transition-colors cursor-pointer"
            title="Log Out"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </nav>

      {/* Main Grid Body */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-6 md:p-8 space-y-8">
        
        {/* Welcome Section Banner */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-3xl border border-purple-500/10 bg-gradient-to-r from-[#0d091a] to-[#09090b] shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-purple-600/5 rounded-full blur-[100px] pointer-events-none" />
          
          <div className="space-y-1">
            <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2">
              Welcome, {session.user?.name || "Creator"}!
              <Sparkles className="h-5 w-5 text-amber-400 animate-pulse" />
            </h1>
            <p className="text-sm text-zinc-400">
              Manage your dynamic forms, check drop-offs, and inspect respondent summaries.
            </p>
          </div>

          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-medium py-6 px-6 shadow-lg shadow-purple-500/10 cursor-pointer hover:scale-[1.01] transition-transform">
                <Plus className="h-4 w-4 mr-2" />
                Create Form
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-zinc-900 border-zinc-800 text-white rounded-2xl">
              <DialogHeader>
                <DialogTitle className="text-lg font-bold text-white">Create New Form</DialogTitle>
                <DialogDescription className="text-zinc-400 text-xs">
                  Brew a clean workspace and start adding customized slide questions.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateFormSubmit} className="space-y-4 pt-2">
                <div className="space-y-2">
                  <Label htmlFor="form-title" className="text-xs text-zinc-300">Form Title</Label>
                  <Input
                    id="form-title"
                    placeholder="e.g. Customer Feedback Survey"
                    value={newFormTitle}
                    onChange={(e) => setNewFormTitle(e.target.value)}
                    className="bg-zinc-950 border-zinc-800 focus:border-purple-500/40 text-white rounded-lg text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="form-desc" className="text-xs text-zinc-300">Description (Optional)</Label>
                  <Input
                    id="form-desc"
                    placeholder="Provide short context..."
                    value={newFormDesc}
                    onChange={(e) => setNewFormDesc(e.target.value)}
                    className="bg-zinc-950 border-zinc-800 focus:border-purple-500/40 text-white rounded-lg text-sm"
                  />
                </div>
                <DialogFooter className="pt-4">
                  <Button
                    type="submit"
                    disabled={createFormMutation.isPending}
                    className="bg-purple-600 hover:bg-purple-500 text-white w-full sm:w-auto"
                  >
                    {createFormMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Brew Workspace"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Workspace Panels Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-6">
          <TabsList className="bg-zinc-900/50 border border-zinc-800 p-1 rounded-2xl inline-flex flex-wrap w-auto">
            <TabsTrigger value="forms" className="rounded-xl data-[state=active]:bg-purple-600 text-xs py-2 px-4 cursor-pointer">
              <Layers className="h-4 w-4 mr-2" />
              Forms Grid
            </TabsTrigger>
            <TabsTrigger
              value="analytics"
              disabled={!selectedFormId}
              className="rounded-xl data-[state=active]:bg-purple-600 text-xs py-2 px-4 cursor-pointer disabled:opacity-20"
            >
              <BarChart3 className="h-4 w-4 mr-2" />
              Funnel Analytics
            </TabsTrigger>
            <TabsTrigger
              value="responses"
              disabled={!selectedFormId}
              className="rounded-xl data-[state=active]:bg-purple-600 text-xs py-2 px-4 cursor-pointer disabled:opacity-20"
            >
              <FileSpreadsheet className="h-4 w-4 mr-2" />
              Submissions Grid
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: FORMS GRID HUB */}
          <TabsContent value="forms" className="outline-none space-y-6">
            <div className="flex items-center gap-3 bg-zinc-900/50 border border-zinc-800 rounded-2xl px-4 py-2 max-w-sm">
              <Search className="h-4 w-4 text-zinc-500" />
              <Input
                placeholder="Search forms by keyword..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-transparent border-0 p-0 text-sm focus-visible:ring-0 focus-visible:ring-offset-0 text-white"
              />
            </div>

            {isLoadingForms ? (
              <div className="p-20 text-center flex flex-col justify-center items-center">
                <Loader2 className="h-8 w-8 animate-spin text-purple-500 mb-2" />
                <p className="text-muted-foreground text-xs">Syncing forms grid...</p>
              </div>
            ) : formsList.length === 0 ? (
              <div className="p-16 border border-dashed border-zinc-800 rounded-3xl text-center text-muted-foreground flex flex-col justify-center items-center space-y-4">
                <span className="text-4xl">🧩</span>
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-slate-300">No forms found</h3>
                  <p className="text-xs text-zinc-500">Create a form above to collect Typeform-style responses.</p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {formsList.map((form: any) => {
                  const isSelected = form.id === selectedFormId;
                  return (
                    <Card
                      key={form.id}
                      className={`border bg-[#09090b]/80 relative overflow-hidden transition-all hover:scale-[1.01] hover:border-purple-600/30 ${isSelected ? "border-purple-600 bg-purple-600/5 shadow-xl shadow-purple-600/5" : "border-zinc-800"}`}
                    >
                      <CardHeader className="pb-3">
                        <div className="flex justify-between items-start gap-2">
                          <CardTitle className="text-base font-bold text-white truncate max-w-[80%]">
                            {form.title}
                          </CardTitle>
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${form.isPublished ? "bg-emerald-600/10 text-emerald-400 border border-emerald-500/10" : "bg-zinc-800 text-zinc-400 border border-zinc-700"}`}>
                            {form.isPublished ? "LIVE" : "DRAFT"}
                          </span>
                        </div>
                        <CardDescription className="text-xs text-zinc-500 truncate mt-1">
                          {form.description || "No description provided"}
                        </CardDescription>
                      </CardHeader>
                      
                      <CardContent className="pb-4 space-y-3">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-zinc-500">Visibility:</span>
                          <span className="font-semibold text-slate-300">{form.visibility}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-zinc-500">Total Submissions:</span>
                          <span className="font-semibold text-purple-400 font-mono">
                            {(form as any).submissionsCount || 0}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-zinc-500">Slug:</span>
                          <span className="font-mono text-zinc-400 font-semibold truncate max-w-[70%]">
                            /{form.slug}
                          </span>
                        </div>
                      </CardContent>

                      <CardFooter className="pt-3 border-t border-zinc-900/50 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            asChild
                            className="border-zinc-800 hover:bg-zinc-800 text-xs px-2.5"
                          >
                            <Link href={`/builder/${form.id}`}>
                              <Edit2 className="h-3.5 w-3.5 mr-1 text-purple-400" />
                              Edit
                            </Link>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={!form.isPublished}
                            onClick={() => copySlugLink(form.slug)}
                            className="border-zinc-800 hover:bg-zinc-800 text-xs px-2.5 cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5 mr-1" />
                            Link
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => duplicateFormMutation.mutate({ id: form.id })}
                            className="border-zinc-800 hover:bg-zinc-800 text-xs px-2.5 cursor-pointer"
                            title="Duplicate"
                          >
                            Clone
                          </Button>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => {
                              setSelectedFormId(form.id);
                              setActiveTab("analytics");
                            }}
                            className="p-2 bg-purple-600/10 hover:bg-purple-600 text-purple-400 hover:text-white rounded-lg transition-colors cursor-pointer"
                            title="View Analytics"
                          >
                            <BarChart3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => deleteFormMutation.mutate({ id: form.id })}
                            className="p-2 bg-red-950/20 hover:bg-red-900/40 text-red-400 rounded-lg transition-colors cursor-pointer"
                            title="Archive"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </CardFooter>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* TAB 2: DETAILED FUNNEL ANALYTICS */}
          <TabsContent value="analytics" className="outline-none space-y-6">
            {isLoadingSummary ? (
              <div className="p-20 text-center flex flex-col justify-center items-center">
                <Loader2 className="h-8 w-8 animate-spin text-purple-500 mb-2" />
                <p className="text-muted-foreground text-xs">Aggregating aggregate metrics...</p>
              </div>
            ) : !analyticsSummary ? (
              <div className="p-16 border border-zinc-800 rounded-3xl text-center text-muted-foreground">
                No analytics found.
              </div>
            ) : (
              <div className="space-y-8">
                {/* Aggregate Widgets */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
                  <Card className="bg-[#09090b]/80 border-zinc-800 p-5 space-y-1">
                    <p className="text-xs text-zinc-500 font-medium">Total Page Views</p>
                    <h3 className="text-3xl font-extrabold text-white font-mono">{analyticsSummary.totalViews}</h3>
                  </Card>
                  <Card className="bg-[#09090b]/80 border-zinc-800 p-5 space-y-1">
                    <p className="text-xs text-zinc-500 font-medium">Funnel Starts</p>
                    <h3 className="text-3xl font-extrabold text-purple-400 font-mono">{analyticsSummary.totalStarts}</h3>
                  </Card>
                  <Card className="bg-[#09090b]/80 border-zinc-800 p-5 space-y-1">
                    <p className="text-xs text-zinc-500 font-medium">Successful Submissions</p>
                    <h3 className="text-3xl font-extrabold text-emerald-400 font-mono">{analyticsSummary.totalSubmissions}</h3>
                  </Card>
                  <Card className="bg-[#09090b]/80 border-zinc-800 p-5 space-y-1">
                    <p className="text-xs text-zinc-500 font-medium">Completion Rate</p>
                    <h3 className="text-3xl font-extrabold text-amber-500 font-mono">{analyticsSummary.completionRate}%</h3>
                  </Card>
                </div>

                {/* Daily Trend Timeline Chart */}
                {trendsData && trendsData.length > 0 && (
                  <Card className="bg-[#09090b]/80 border-zinc-800 p-6 space-y-4">
                    <CardHeader className="p-0">
                      <CardTitle className="text-base font-bold text-white flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-purple-400" />
                        Daily Funnel Traffic Trends
                      </CardTitle>
                      <CardDescription className="text-xs text-zinc-500">
                        Visualizing traffic views and final submissions over the last 30 days
                      </CardDescription>
                    </CardHeader>
                    <div className="h-72 w-full pt-4">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={trendsData}>
                          <defs>
                            <linearGradient id="colorViews" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.2} />
                              <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="colorSubmits" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#10b981" stopOpacity={0.2} />
                              <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" opacity={0.3} />
                          <XAxis dataKey="day" stroke="#71717a" fontSize={10} />
                          <YAxis stroke="#71717a" fontSize={10} />
                          <Tooltip contentStyle={{ backgroundColor: "#18181b", borderColor: "#27272a", borderRadius: "10px" }} />
                          <Area type="monotone" dataKey="views" stroke="#8b5cf6" strokeWidth={2} fillOpacity={1} fill="url(#colorViews)" name="Views" />
                          <Area type="monotone" dataKey="submissions" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorSubmits)" name="Submissions" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>
                )}

                {/* Drop off per question charts */}
                {dropoffData && dropoffData.length > 0 && (
                  <Card className="bg-[#09090b]/80 border-zinc-800 p-6 space-y-4">
                    <CardHeader className="p-0">
                      <CardTitle className="text-base font-bold text-white">
                        Question Drop-Off Analysis
                      </CardTitle>
                      <CardDescription className="text-xs text-zinc-500">
                        Tracks where respondents drop off and abandon your form slides
                      </CardDescription>
                    </CardHeader>
                    <div className="h-64 w-full pt-4">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={dropoffData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" opacity={0.3} />
                          <XAxis dataKey="label" stroke="#71717a" fontSize={9} />
                          <YAxis stroke="#71717a" fontSize={9} />
                          <Tooltip contentStyle={{ backgroundColor: "#18181b", borderColor: "#27272a", borderRadius: "10px" }} />
                          <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Drop-Off Count" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>
                )}
              </div>
            )}
          </TabsContent>

          {/* TAB 3: DYNAMIC SUBMISSIONS GRID */}
          <TabsContent value="responses" className="outline-none space-y-6">
            {isLoadingSubmissions ? (
              <div className="p-20 text-center flex flex-col justify-center items-center">
                <Loader2 className="h-8 w-8 animate-spin text-purple-500 mb-2" />
                <p className="text-muted-foreground text-xs">Assembling submissions database...</p>
              </div>
            ) : !submissionsData || submissionsData.submissions.length === 0 ? (
              <div className="p-16 border border-zinc-800 rounded-3xl text-center text-muted-foreground flex flex-col items-center justify-center space-y-2">
                <span className="text-4xl">📭</span>
                <p className="text-sm font-semibold">No responses recorded yet</p>
                <p className="text-xs text-zinc-500">Once public users start filling out form slides, responses will appear here.</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-semibold text-zinc-400">
                    Showing {submissionsData.submissions.length} submission records
                  </h3>
                  <Button
                    onClick={handleExportCsv}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs cursor-pointer shadow-lg"
                  >
                    <FileSpreadsheet className="h-4 w-4 mr-2" />
                    Export CSV Spreadsheet
                  </Button>
                </div>

                <div className="border border-zinc-800 rounded-2xl bg-[#09090b]/80 overflow-x-auto shadow-2xl">
                  <Table>
                    <TableHeader className="border-b border-zinc-800">
                      <TableRow className="hover:bg-zinc-900/10">
                        <TableHead className="text-zinc-500 text-xs font-semibold">Respondent Email</TableHead>
                        <TableHead className="text-zinc-500 text-xs font-semibold">Duration (s)</TableHead>
                        <TableHead className="text-zinc-500 text-xs font-semibold">Browser / Device</TableHead>
                        <TableHead className="text-zinc-500 text-xs font-semibold">Submission Date</TableHead>
                        
                        {/* Dynamic columns matching question labels */}
                        {submissionsData.fields.map((field: any) => (
                          <TableHead key={field.id} className="text-zinc-400 text-xs font-semibold min-w-[150px]">
                            {field.label}
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {submissionsData.submissions.map((sub: any) => (
                        <TableRow key={sub.id} className="border-b border-zinc-900/50 hover:bg-zinc-900/20">
                          <TableCell className="text-xs font-semibold text-slate-300">
                            {sub.respondentEmail || "Anonymous"}
                          </TableCell>
                          <TableCell className="text-xs font-mono text-zinc-500">
                            {sub.completionTimeSeconds}s
                          </TableCell>
                          <TableCell className="text-xs text-zinc-500">
                            {sub.browser || "Unknown"} / {sub.deviceType || "Desktop"}
                          </TableCell>
                          <TableCell className="text-xs text-zinc-500">
                            {new Date(sub.createdAt).toLocaleDateString()}
                          </TableCell>

                          {/* Render dynamic answer values aligned to fields */}
                          {submissionsData.fields.map((field: any) => {
                            const val = sub.answers[field.id];
                            let displayVal = "-";
                            if (val !== undefined && val !== null && val !== "") {
                              displayVal = Array.isArray(val) ? val.join(", ") : String(val);
                            }
                            return (
                              <TableCell key={field.id} className="text-xs text-slate-300 max-w-[200px] truncate">
                                {displayVal}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>

      </div>
    </div>
  );
}
