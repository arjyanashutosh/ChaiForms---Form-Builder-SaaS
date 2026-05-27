"use client";

import React from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "~/components/ui/card";
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Zap,
  BarChart3,
  Terminal,
  Layers,
  Heart,
  Check,
} from "lucide-react";
import { PRICING_PLANS } from "@repo/config";

export default function LandingPage() {
  const { data: session } = useSession();

  return (
    <div className="min-h-screen bg-[#09090b] text-white flex flex-col font-sans relative overflow-hidden">
      
      {/* Dynamic Backglow Gradients */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-purple-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-20 left-1/4 w-[400px] h-[400px] bg-indigo-500/5 rounded-full blur-[100px] pointer-events-none" />

      {/* Top Navbar */}
      <nav className="h-16 border-b border-zinc-900 bg-[#09090b]/80 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2">
          <span className="h-8 w-8 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center text-white font-bold text-base shadow-md">
            ☕
          </span>
          <span className="font-extrabold text-lg bg-gradient-to-r from-purple-200 to-white bg-clip-text text-transparent">
            ChaiForms
          </span>
        </div>
        
        <div className="flex items-center gap-3">
          {session ? (
            <Button
              size="sm"
              asChild
              className="bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
            >
              <Link href="/dashboard">
                Dashboard
                <ArrowRight className="h-4 w-4 ml-1.5" />
              </Link>
            </Button>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                asChild
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <Link href="/signin">Sign In</Link>
              </Button>
              <Button
                size="sm"
                asChild
                className="bg-purple-600 hover:bg-purple-500 text-white cursor-pointer"
              >
                <Link href="/signup">Sign Up</Link>
              </Button>
            </>
          )}
        </div>
      </nav>

      {/* Hero Banner Section */}
      <section className="flex-1 flex flex-col items-center justify-center text-center px-6 py-20 max-w-4xl mx-auto space-y-8 z-10">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-600/10 border border-purple-500/20 text-purple-400 text-xs font-semibold animate-pulse">
          <Sparkles className="h-3.5 w-3.5" />
          Conversational Forms Evolved
        </div>

        <h1 className="text-4xl md:text-6xl font-extrabold leading-tight tracking-tight text-white">
          Collect responses. <br className="hidden sm:inline" />
          <span className="bg-gradient-to-r from-purple-400 via-indigo-300 to-white bg-clip-text text-transparent">
            One cup at a time.
          </span>
        </h1>

        <p className="text-zinc-400 text-base md:text-lg max-w-xl mx-auto">
          ChaiForms is the premium, Typeform-style builder that helps you design stunning slide questions, enforce dynamic Zod checks, and analyze drop-offs with ease.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-4 pt-2 justify-center w-full max-w-xs sm:max-w-none mx-auto">
          {session ? (
            <Button
              size="lg"
              asChild
              className="w-full sm:w-auto bg-gradient-to-r from-purple-600 to-indigo-600 text-white cursor-pointer py-6 text-base"
            >
              <Link href="/dashboard">
                Open Dashboard
                <ArrowRight className="h-5 w-5 ml-2" />
              </Link>
            </Button>
          ) : (
            <>
              <Button
                size="lg"
                asChild
                className="w-full sm:w-auto bg-gradient-to-r from-purple-600 to-indigo-600 text-white cursor-pointer py-6 text-base hover:scale-[1.01] transition-transform shadow-lg shadow-purple-500/10"
              >
                <Link href="/signup">
                  Build Forms Free
                  <ArrowRight className="h-5 w-5 ml-2" />
                </Link>
              </Button>
              <Button
                variant="outline"
                size="lg"
                asChild
                className="w-full sm:w-auto border-zinc-800 hover:bg-zinc-800 text-zinc-300 hover:text-white py-6 text-base"
              >
                <Link href="/signin">Sign In Creator</Link>
              </Button>
            </>
          )}
        </div>
      </section>

      {/* Feature Section Grid */}
      <section className="max-w-6xl w-full mx-auto px-6 py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 z-10">
        <Card className="bg-zinc-900/30 border-zinc-800 p-6 space-y-4">
          <span className="p-3 bg-purple-600/10 text-purple-400 rounded-xl inline-block">
            <Zap className="h-5 w-5" />
          </span>
          <h3 className="text-base font-bold text-white">conversational UI</h3>
          <p className="text-xs text-zinc-500 leading-relaxed">
            Beautiful slide-question transitions with full keyboard layouts to improve answer ratios.
          </p>
        </Card>

        <Card className="bg-zinc-900/30 border-zinc-800 p-6 space-y-4">
          <span className="p-3 bg-emerald-600/10 text-emerald-400 rounded-xl inline-block">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <h3 className="text-base font-bold text-white">Dynamic Zod Checks</h3>
          <p className="text-xs text-zinc-500 leading-relaxed">
            Server-side schema validation engine compiled dynamically at runtime based on DB constraints.
          </p>
        </Card>

        <Card className="bg-zinc-900/30 border-zinc-800 p-6 space-y-4">
          <span className="p-3 bg-blue-600/10 text-blue-400 rounded-xl inline-block">
            <BarChart3 className="h-5 w-5" />
          </span>
          <h3 className="text-base font-bold text-white">Drop-Off Analytics</h3>
          <p className="text-xs text-zinc-500 leading-relaxed">
            Spot exactly which slide question causes user drops, and visualize completion timelines.
          </p>
        </Card>

        <Card className="bg-zinc-900/30 border-zinc-800 p-6 space-y-4">
          <span className="p-3 bg-amber-600/10 text-amber-400 rounded-xl inline-block">
            <Terminal className="h-5 w-5" />
          </span>
          <h3 className="text-base font-bold text-white">Scalar API Docs</h3>
          <p className="text-xs text-zinc-500 leading-relaxed">
            Interactive, beautiful developer documentation. Generate prefixed API tokens in your console.
          </p>
        </Card>
      </section>

      {/* Pricing Sections */}
      <section className="max-w-4xl w-full mx-auto px-6 py-16 space-y-12 z-10">
        <div className="text-center space-y-2">
          <h2 className="text-3xl font-extrabold text-white">SaaSy Pricing Plans</h2>
          <p className="text-sm text-zinc-500 max-w-sm mx-auto">
            Choose the perfect amount of form power you need today.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-2xl mx-auto">
          {PRICING_PLANS.map((plan: any) => (
            <Card
              key={plan.id}
              className={`bg-[#09090b]/80 border relative overflow-hidden flex flex-col justify-between ${plan.id === "pro" ? "border-purple-600 shadow-xl shadow-purple-600/5 bg-gradient-to-b from-[#0d091a] to-[#09090b]" : "border-zinc-800"}`}
            >
              {plan.id === "pro" && (
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-purple-500 to-indigo-500" />
              )}
              
              <CardHeader>
                <div className="flex justify-between items-start">
                  <CardTitle className="text-lg font-bold text-white">{plan.name}</CardTitle>
                  {plan.id === "pro" && (
                    <span className="px-2 py-0.5 rounded-full bg-purple-600 text-[8px] font-bold text-white">
                      POPULAR
                    </span>
                  )}
                </div>
                <CardDescription className="text-xs text-zinc-500 mt-1">{plan.description}</CardDescription>
                
                <div className="pt-4 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-white font-mono">${plan.price}</span>
                  <span className="text-xs text-zinc-500">/ {plan.interval}</span>
                </div>
              </CardHeader>
              
              <CardContent className="space-y-3 flex-1 pt-2">
                {plan.features.map((f: any, idx: number) => (
                  <div key={idx} className="flex items-start gap-2.5 text-xs text-zinc-300">
                    <Check className="h-4 w-4 text-purple-400 shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </div>
                ))}
              </CardContent>

              <CardFooter className="pt-6">
                <Button
                  asChild
                  className={`w-full py-5 text-xs font-semibold cursor-pointer ${plan.id === "pro" ? "bg-purple-600 hover:bg-purple-500 text-white" : "border-zinc-800 hover:bg-zinc-800 text-zinc-300 hover:text-white"}`}
                  variant={plan.id === "pro" ? "default" : "outline"}
                >
                  <Link href="/signup">Get Started</Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </section>

      {/* Subtle Footer */}
      <footer className="h-16 border-t border-zinc-900/60 bg-[#09090b]/80 backdrop-blur-md flex items-center justify-center text-xs text-zinc-600 z-10">
        <p className="flex items-center gap-1.5">
          Made with <Heart className="h-3.5 w-3.5 text-red-500 fill-red-500" /> by ChaiForms team &copy; 2026
        </p>
      </footer>
    </div>
  );
}
